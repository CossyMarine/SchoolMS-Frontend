import { useEffect, useState } from "react";
import API from "../../api/axios";
import { Chip } from "../admin/exams/examKit";
import { printHTML } from "../../utils/printDoc";
import { reportCardHTML, overallTiles } from "../../utils/reportCardPrint";

const r1 = (v) => Math.round(v * 10) / 10;
const box = "bg-white border border-slate-200 rounded-2xl p-4";

export default function ReportCard({ studentId, classId }) {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [report, setReport] = useState(null);
  const [progress, setProgress] = useState([]);
  const [student, setStudent] = useState(null);
  const [school, setSchool] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setExams([]); setExamId(""); setStudent(null); setProgress([]); setLoading(true);
    API.get("/exams", { params: { classId } }).then((res) => {
      if (!alive) return;
      const published = res.data.exams.filter((e) => e.status === "approved");
      setExams(published);
      setExamId(published[0]?._id || "");
      if (!published.length) setLoading(false);
    }).catch(() => alive && setLoading(false));
    API.get("/students/me").then((r) => alive && setStudent(r.data.students.find((s) => s._id === studentId))).catch(() => {});
    API.get(`/analytics/students/${studentId}`).then((r) => alive && setProgress(r.data.progress)).catch(() => {});
    API.get("/school-config").then((r) => alive && setSchool(r.data.school)).catch(() => {});
    return () => { alive = false; };
  }, [studentId, classId]);

  useEffect(() => {
    setReport(null);
    if (!examId) return;
    let alive = true;
    setLoading(true);
    Promise.all([
      API.get(`/exams/${examId}/student/${studentId}`),
      API.get(`/rubrics/exams/${examId}/student/${studentId}`).catch(() => ({ data: { results: [] } })),
    ])
      .then(([card, rubric]) => alive && setReport({ ...card.data, rubrics: rubric.data.results }))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [examId, studentId]);

  const results = [...(report?.results || [])].sort((a, b) => (a.subject?.name || "").localeCompare(b.subject?.name || ""));
  const show = (key) => report?.layout?.[key] !== false;
  const names = (list) => (list || []).map((s) => s.name || `${s.subject}: ${s.criterion}`);
  const strengths = report ? [...names(report.strengths), ...names(report.competency?.strengths)] : [];
  const improve = report ? [...names(report.improvements), ...names(report.competency?.improvements)] : [];
  const change = (id) => report?.comparison?.subjects.find((s) => s.subject === id)?.change;

  const download = () =>
    printHTML(reportCardHTML({
      school,
      exam: report.exam,
      card: report,
      remark: report.remark,
      student: {
        name: student ? `${student.firstName} ${student.lastName}` : report.overall?.name,
        admissionNumber: student?.admissionNumber || report.overall?.admissionNumber,
        className: student?.class?.name,
      },
    }));

  return (
    <div className="space-y-3">
      <h3 className="font-bold text-slate-900">Results and report card</h3>
      <div className="flex flex-wrap gap-2">
        {exams.map((e) => <Chip key={e._id} on={e._id === examId} onClick={() => setExamId(e._id)}>{e.name} · {e.term} {e.academicYear}</Chip>)}
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading…</p>
      ) : !report ? (
        <p className="text-sm text-slate-400">{exams.length ? "Couldn’t load this report card." : "Results have not been published yet."}</p>
      ) : (
        <>
          <button onClick={download} className="w-full bg-orange-500 text-white text-sm font-bold py-3 rounded-xl">Download PDF</button>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {overallTiles(report).map(([label, value]) => (
              <div key={label} className={box}><p className="text-xs text-slate-500">{label}</p><p className="text-lg font-bold text-orange-600">{value}</p></div>
            ))}
          </div>

          {results.map((r) => (
            <div key={r._id} className={`${box} space-y-1`}>
              <div className="flex justify-between gap-2 text-sm"><b>{r.subject?.name}</b><b>{r1(r.totalPercentage)}% · {r.grade || "—"}</b></div>
              <p className="text-xs text-slate-500">
                {[
                  r.descriptor,
                  show("showPoints") && r.points != null && `${r.points} points`,
                  ...(r.scores || []).map((s) => `${s.componentName}: ${s.score}/${s.maxScore}`),
                  ...(show("showPapers") ? r.paperScores || [] : []).map((p) => `${p.name}: ${p.state === "entered" ? `${p.score}/${p.maxScore}` : p.state}`),
                  show("showClassAverage") && report.subjectMeans?.[r.subject?._id] != null && `Class average ${report.subjectMeans[r.subject._id]}%`,
                  show("showPositions") && r.classPosition && `Subject position ${r.classPosition}`,
                  typeof change(r.subject?._id) === "number" && `Change ${change(r.subject._id)}`,
                  report.official?.subjects[r.subject?._id] && `${report.official.authority}: ${report.official.subjects[r.subject._id]}`,
                ].filter(Boolean).join(" · ")}
              </p>
              {show("showComments") && r.teacherComment && <p className="text-xs italic">{r.teacherComment}</p>}
            </div>
          ))}

          {report.rubrics.map((x) => (
            <div key={x._id} className={`${box} space-y-1`}>
              <b className="text-sm">{x.subject?.name}</b>
              {x.ratings.map((y) => (
                <div key={y.criterionId} className="flex justify-between gap-2 text-xs"><span>{y.criterion}</span><b>{y.code} · {y.label}</b></div>
              ))}
              {x.comment && <p className="text-xs italic">{x.comment}</p>}
            </div>
          ))}

          {strengths.length > 0 && <div className={box}><b className="text-sm">Strengths</b><p className="text-xs">{strengths.join(", ")}</p></div>}
          {improve.length > 0 && <div className={box}><b className="text-sm">Needs improvement</b><p className="text-xs">{improve.join(", ")}</p></div>}
          {report.remark && <div className={box}><b className="text-sm">Class teacher’s remarks</b><p className="text-sm">{report.remark}</p></div>}
        </>
      )}

      {progress.length > 1 && (
        <div className={`${box} space-y-1`}>
          <b className="text-sm">Progress over time</b>
          {progress.map((p) => (
            <div key={p.examId} className="flex justify-between gap-2 text-xs">
              <span>{p.name} · {p.term} {p.academicYear}</span>
              <b>{p.mean == null ? "—" : `${r1(p.mean)}%`}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
