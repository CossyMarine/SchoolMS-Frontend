import { useEffect, useState } from "react";
import API from "../../../api/axios";

const input = "border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white";

export default function PaperAnalysis() {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [key, setKey] = useState("");
  const [results, setResults] = useState([]);
  const exam = exams.find((e) => e._id === examId);
  const setup = exam?.paperSetups.find((s) => `${s.class}:${s.subject}` === key);

  useEffect(() => {
    API.get("/exams").then((r) => setExams(r.data.exams.filter((e) => e.paperSetups?.length))).catch(() => {});
  }, []);

  useEffect(() => {
    setResults([]);
    if (!setup) return;
    let alive = true;
    API.get(`/exams/${examId}/class/${setup.class}`)
      .then((r) => alive && setResults(r.data.results.filter((x) => x.subject?._id === setup.subject)))
      .catch(() => {});
    return () => { alive = false; };
  }, [examId, key]);

  const rows = (setup?.papers || []).map((p) => {
    const marks = results.map((r) => r.paperScores?.find((s) => s.paperId === p._id)).filter(Boolean);
    const pct = marks.filter((m) => m.state === "entered").map((m) => (m.score / p.maxScore) * 100);
    const fix = (v) => (pct.length ? `${Math.round(v * 10) / 10}%` : "—");
    return [
      p.name,
      pct.length,
      fix(pct.reduce((a, b) => a + b, 0) / pct.length),
      fix(Math.max(...pct)),
      fix(Math.min(...pct)),
      marks.filter((m) => m.state === "absent").length,
    ];
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select className={input} value={examId} onChange={(e) => { setExamId(e.target.value); setKey(""); }}>
          <option value="">Choose exam…</option>
          {exams.map((e) => <option key={e._id} value={e._id}>{e.name} · {e.term}</option>)}
        </select>
        <select className={input} value={key} onChange={(e) => setKey(e.target.value)}>
          <option value="">Class and subject…</option>
          {exam?.paperSetups.map((s) => <option key={`${s.class}:${s.subject}`} value={`${s.class}:${s.subject}`}>{s.className} · {s.subjectName}</option>)}
        </select>
      </div>
      {setup && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>{["Paper", "Sat", "Mean", "Highest", "Lowest", "Absent"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className="px-4 py-2">{v}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
