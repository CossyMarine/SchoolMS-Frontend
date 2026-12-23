import { useEffect, useState } from "react";
import API from "../../api/axios";
import { Chip } from "../admin/exams/examKit";

const r1 = (v) => Math.round(v * 10) / 10;
const paperText = (p) => (p.state === "entered" ? `${p.name}: ${p.score}/${p.maxScore}` : `${p.name}: ${p.state}`);

export default function ReportCard({ studentId, classId }) {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [report, setReport] = useState(null);
  const [remark, setRemark] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setExams([]);
    setExamId("");
    API.get("/exams", { params: { classId } })
      .then((res) => {
        if (!alive) return;
        const published = res.data.exams.filter((e) => e.status === "approved");
        setExams(published);
        setExamId(published[0]?._id || "");
        if (!published.length) setLoading(false);
      })
      .catch(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [classId]);

  useEffect(() => {
    setReport(null);
    setRemark("");
    if (!examId) return;
    let alive = true;
    setLoading(true);
    API.get(`/exams/${examId}/student/${studentId}`)
      .then((res) => alive && setReport(res.data))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    API.get(`/exams/${examId}/student/${studentId}/remark`)
      .then((res) => alive && setRemark(res.data.remark || ""))
      .catch(() => {});
    return () => { alive = false; };
  }, [examId, studentId]);

  const results = [...(report?.results || [])].sort((a, b) => (a.subject?.name || "").localeCompare(b.subject?.name || ""));
  const o = report?.overall || {};
  const tiles = report && [
    ["Mean", results.length ? `${report.overallMean}%` : "—"],
    ["Grade", o.grade || "—"],
    ...(o.points != null ? [["Points", o.points]] : []),
    ...(o.rank ? [["Class position", `${o.rank} of ${o.of}`]] : []),
    ...(o.streamRank && o.stream ? [["Stream position", `${o.streamRank} of ${o.streamSize}`]] : []),
  ];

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
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {tiles.map(([label, value]) => (
              <div key={label} className="bg-white border border-slate-200 rounded-2xl p-3">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="text-xl font-bold text-orange-600">{value}</p>
              </div>
            ))}
          </div>

          {results.map((r) => (
            <div key={r._id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
              <div className="flex justify-between gap-2">
                <b className="text-sm">{r.subject?.name}</b>
                <span className="text-sm font-bold">{r1(r.totalPercentage)}% · {r.grade || "—"}</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: `${r.totalPercentage}%` }} />
              </div>
              <p className="text-xs text-slate-500">
                {[...(r.scores || []).map((s) => `${s.componentName}: ${s.score}/${s.maxScore}`), ...(r.paperScores || []).map(paperText)].join(" · ")}
                {r.classPosition && ` · Subject position ${r.classPosition}`}
              </p>
              {r.teacherComment && <p className="text-xs italic text-slate-600">{r.teacherComment}</p>}
            </div>
          ))}

          {remark && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
              <p className="text-xs font-bold text-slate-500">Class teacher’s remarks</p>
              <p className="text-sm text-slate-700">{remark}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
