import { useEffect, useState } from "react";
import API from "../../api/axios";

const paperText = (p) =>
  p.state === "entered"
    ? `${p.name}: ${p.score}/${p.maxScore} (${Math.round((p.score / p.maxScore) * 100)}%)`
    : `${p.name}: ${p.state}`;

export default function ReportCard({ studentId, classId }) {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [report, setReport] = useState(null);
  const [remark, setRemark] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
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

  const comps = report?.exam?.components || [];
  const results = [...(report?.results || [])].sort((a, b) =>
    (a.subject?.name || "").localeCompare(b.subject?.name || "")
  );
  const compScore = (r, c) => {
    const s = r.scores.find((x) => String(x.componentId) === String(c._id));
    if (!s) return "—";
    return s.maxScore === 100 ? s.score : `${s.score}/${s.maxScore}`;
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
      <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-gray-200">
        <h3 className="font-bold text-gray-900">Results & Report Card</h3>
        {exams.length > 1 && (
          <select value={examId} onChange={(e) => setExamId(e.target.value)} className="text-xs border border-gray-300 rounded-lg px-2 py-1">
            {exams.map((e) => <option key={e._id} value={e._id}>{e.name} · {e.term}</option>)}
          </select>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-gray-400">Loading…</p>
      ) : !report ? (
        <p className="text-xs text-gray-400">{exams.length ? "Couldn't load this report card." : "Results have not been published yet."}</p>
      ) : (
        <>
          <p className="text-xs text-gray-500 mb-3">
            Overall mean · {report.exam.term}: <b className="text-lg text-brand-orange">{report.overallMean}%</b>
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600">
              <thead className="text-gray-500 uppercase border-b border-gray-200">
                <tr>
                  <th className="py-2 pr-3">Subject</th>
                  {comps.map((c) => <th key={c._id} className="py-2 pr-3">{c.name} ({c.weight}%)</th>)}
                  <th className="py-2 pr-3">Score</th>
                  <th className="py-2 pr-3">Grade</th>
                  <th className="py-2">Position</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {results.map((r) => (
                  <tr key={r._id}>
                    <td className="py-2 pr-3 font-semibold text-gray-900">
                      {r.subject?.name}
                      {r.paperScores?.length > 0 && (
                        <span className="block text-[10px] font-normal text-gray-500">{r.paperScores.map(paperText).join(" · ")}</span>
                      )}
                      {r.teacherComment && <span className="block text-[10px] font-normal italic text-gray-400">{r.teacherComment}</span>}
                    </td>
                    {comps.map((c) => <td key={c._id} className="py-2 pr-3">{compScore(r, c)}</td>)}
                    <td className="py-2 pr-3">{Math.round(r.totalPercentage * 10) / 10}%</td>
                    <td className="py-2 pr-3">{r.grade}</td>
                    <td className="py-2">{r.classPosition || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {remark && (
            <div className="mt-4 border border-gray-200 rounded-lg p-3 bg-gray-50">
              <p className="text-[10px] font-bold uppercase text-gray-500 mb-1">Class teacher's remarks</p>
              <p className="text-xs text-gray-700">{remark}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
