import { useEffect, useState } from "react";
import API from "../../api/axios";
import { Chip } from "../admin/exams/examKit";
import { printHTML } from "../../utils/printDoc";
import { reportCardHTML } from "../../utils/reportCardPrint";

const r1 = (v) => Math.round(v * 10) / 10;
const box = "bg-white border border-slate-200 rounded-2xl p-4";

export default function ReportCard({ studentId, classId }) {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [report, setReport] = useState(null);
  const [remark, setRemark] = useState("");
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
    setReport(null); setRemark("");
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
    API.get(`/exams/${examId}/student/${studentId}/remark`)
      .then((r) => alive && setRemark(r.data.remark || "")).catch(() => {});
    return () => { alive = false; };
  }, [examId, studentId]);

  const results = [...(report?.results || [])].sort((a, b) => (a.subject?.name || "").localeCompare(b.subject?.name || ""));
  const o = report?.overall || {};
  const show = (key) => report?.layout?.[key] !== false;
  const official = report?.official;
  const tiles = results.length ? [
    ["Mean", `${report.overallMean}%`],
    ["Grade", o.grade || "—"],
    show("showPoints") && o.points != null && ["Points", o.points],
    show("showPositions") && o.rank && ["Class position", `${o.rank} of ${o.of}`],
    show("showPositions") && o.stream && o.streamRank && ["Stream position", `${o.streamRank} of ${o.streamSize}`],
  ].filter(Boolean) : [];

  const download = () =>
    printHTML(reportCardHTML({
      school,
      exam: report.exam,
      card: report,
      remark,
      student: {
        name: student ? `${student.firstName} ${student.lastName}` : o.name,
        admissionNumber: student?.admissionNumber || o.admissionNumber,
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
          <p className="text-xs text-slate-400 text-center">Choose “Save as PDF” in the print window.</p>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {tiles.map(([label, value]) => (
              <div key={label} className={box}><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-bold text-orange-600">{value}</p></div>
            ))}
          </div>

          {results.map((r) => (
            <div key={r._id} className={`${box} space-y-2`}>
              <div className="flex justify-between gap-2 text-sm"><b>{r.subject?.name}</b><b>{r1(r.totalPercentage)}% · {r.grade || "—"}</b></div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: `${r.totalPercentage}%` }} />
              </div>
              <p className="text-xs text-slate-500">
                {(r.scores || []).map((s) => `${s.componentName}: ${s.score}/${s.maxScore}`).join(" · ")}
                {show("showPapers") && (r.paperScores || []).map((p) => ` · ${p.name}: ${p.state === "entered" ? `${p.score}/${p.maxScore}` : p.state}`).join("")}
                {show("showPositions") && r.classPosition ? ` · Subject position ${r.classPosition}` : ""}
                {official?.subjects[r.subject?._id] && ` · ${official.authority}: ${official.subjects[r.subject._id]}`}
              </p>
              {show("showComments") && r.teacherComment && <p className="text-xs italic text-slate-600">{r.teacherComment}</p>}
            </div>
          ))}

          {report.rubrics.map((x) => (
            <div key={x._id} className={`${box} space-y-2`}>
              <b className="text-sm">{x.subject?.name}</b>
              {x.ratings.map((y) => (
                <div key={y.criterionId} className="flex justify-between gap-2 text-xs">
                  <span>{y.criterion}</span>
                  <span title={y.label} className="shrink-0 font-bold text-orange-600">{y.code} · {y.label}</span>
                </div>
              ))}
              {x.comment && <p className="text-xs italic text-slate-600">{x.comment}</p>}
            </div>
          ))}

          {remark && <div className={box}><p className="text-xs font-bold text-slate-500">Class teacher’s remarks</p><p className="text-sm">{remark}</p></div>}
        </>
      )}

      {progress.length > 1 && (
        <div className={`${box} space-y-2`}>
          <b className="text-sm">Progress over time</b>
          {progress.map((p, i) => {
            const change = i ? r1(p.mean - progress[i - 1].mean) : 0;
            return (
              <div key={p.examId} className="flex justify-between gap-2 text-xs">
                <span>{p.name} · {p.term} {p.academicYear}</span>
                <b className={change > 0 ? "text-emerald-600" : change < 0 ? "text-red-600" : ""}>
                  {r1(p.mean)}%{change ? ` (${change > 0 ? "▲" : "▼"} ${Math.abs(change)})` : ""}
                </b>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
