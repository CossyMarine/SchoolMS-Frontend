// src/components/portal/ReportCard.jsx
import { useEffect, useState } from "react";
import API from "../../api/axios";

export default function ReportCard({ studentId, classId, compact }) {
  const [exams, setExams] = useState([]); // approved (published) exams only
  const [selectedExamId, setSelectedExamId] = useState(null);
  const [report, setReport] = useState(null);
  const [remark, setRemark] = useState("");
  const [loading, setLoading] = useState(true);

  // Only approved exams are published to parents — the API returns 403 for the rest,
  // so listing them here used to hide older approved results behind a newer draft exam.
  useEffect(() => {
    let alive = true;
    setLoading(true);
    API.get("/exams", { params: { classId } })
      .then((res) => {
        if (!alive) return;
        const published = res.data.exams.filter((e) => e.status === "approved");
        setExams(published);
        setSelectedExamId(published[0]?._id || null); // newest approved first
        if (!published.length) setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setExams([]);
        setSelectedExamId(null);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [classId]);

  useEffect(() => {
    if (!selectedExamId) {
      setReport(null);
      setRemark("");
      return;
    }
    let alive = true;
    setLoading(true);
    setReport(null);
    setRemark("");
    API.get(`/exams/${selectedExamId}/student/${studentId}`)
      .then((res) => alive && setReport(res.data))
      .catch(() => alive && setReport(null))
      .finally(() => alive && setLoading(false));
    API.get(`/exams/${selectedExamId}/student/${studentId}/remark`)
      .then((res) => alive && setRemark(res.data.remark || ""))
      .catch(() => alive && setRemark(""));
    return () => {
      alive = false;
    };
  }, [selectedExamId, studentId]);

  const comps = report?.exam?.components || [];
  const results = [...(report?.results || [])].sort((a, b) =>
    (a.subject?.name || "").localeCompare(b.subject?.name || "")
  );
  const shown = compact ? results.slice(0, 4) : results;

  const compScore = (r, c) => {
    const s = (r.scores || []).find((x) => String(x.componentId) === String(c._id));
    if (!s) return "—";
    return s.maxScore === 100 ? s.score : `${s.score}/${s.maxScore}`;
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-200">
        <h3 className="font-bold text-gray-900">Results & Report Card</h3>
        {exams.length > 1 && (
          <select
            value={selectedExamId || ""}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="text-xs border border-gray-300 rounded-lg px-2 py-1"
          >
            {exams.map((e) => (
              <option key={e._id} value={e._id}>
                {e.name} · {e.term}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-gray-400">Loading…</p>
      ) : !report ? (
        <p className="text-xs text-gray-400">
          {exams.length === 0 ? "Results have not been published yet." : "Couldn't load this report card."}
        </p>
      ) : (
        <>
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs text-gray-500">
              Overall Mean{report.exam?.term ? ` · ${report.exam.term}` : ""}
            </span>
            <span className="text-lg font-bold text-brand-orange">{report.overallMean}%</span>
          </div>

          {results.length === 0 ? (
            <p className="text-xs text-gray-400">No marks were recorded for this exam.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="text-gray-500 uppercase border-b border-gray-200">
                  <tr>
                    <th className="py-2">Subject</th>
                    {!compact && comps.map((c) => (
                      <th key={c._id} className="py-2">{c.name} ({c.weight}%)</th>
                    ))}
                    <th className="py-2">Score</th>
                    <th className="py-2">Grade</th>
                    {!compact && <th className="py-2">Position</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {shown.map((r) => (
                    <tr key={r._id}>
                      <td className="py-2 font-semibold text-gray-900">
                        {r.subject?.name}
                        {!compact && r.teacherComment && (
                          <span className="block text-[10px] font-normal italic text-gray-400">{r.teacherComment}</span>
                        )}
                      </td>
                      {!compact && comps.map((c) => (
                        <td key={c._id} className="py-2">{compScore(r, c)}</td>
                      ))}
                      <td className="py-2">{Math.round(r.totalPercentage * 10) / 10}%</td>
                      <td className="py-2">{r.grade}</td>
                      {!compact && <td className="py-2">{r.classPosition || "—"}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!compact && remark && (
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
