import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card } from "./examKit";

const r1 = (v) => Math.round(v * 10) / 10;

export default function PaperAnalysis() {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [key, setKey] = useState("");
  const [results, setResults] = useState([]);
  const exam = exams.find((e) => e._id === examId);
  const setup = exam?.paperSetups.find((s) => `${s.class}:${s.subject}` === key);

  useEffect(() => {
    API.get("/exams")
      .then((r) => setExams(r.data.exams.filter((e) => e.paperSetups?.length)))
      .catch(() => toast.error("Failed to load exams"));
  }, []);

  useEffect(() => {
    setResults([]);
    if (!setup) return;
    let alive = true;
    API.get(`/exams/${examId}/class/${setup.class}`)
      .then((r) => alive && setResults(r.data.results.filter((x) => x.subject?._id === setup.subject)))
      .catch(() => toast.error("Failed to load results"));
    return () => { alive = false; };
  }, [examId, key]);

  return (
    <div className="space-y-3">
      <Card title="1. Exam">
        <div className="flex flex-wrap gap-2">
          {exams.map((e) => <Chip key={e._id} on={e._id === examId} onClick={() => { setExamId(e._id); setKey(""); }}>{e.name} · {e.term}</Chip>)}
          {!exams.length && <p className="text-xs text-slate-400">No exams with papers yet.</p>}
        </div>
      </Card>

      {exam && (
        <Card title="2. Class and subject">
          <div className="flex flex-wrap gap-2">
            {exam.paperSetups.map((s) => {
              const k = `${s.class}:${s.subject}`;
              return <Chip key={k} on={k === key} onClick={() => setKey(k)}>{s.className} · {s.subjectName}</Chip>;
            })}
          </div>
        </Card>
      )}

      {setup && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {setup.papers.map((p) => {
            const marks = results.map((r) => r.paperScores?.find((s) => s.paperId === p._id)).filter(Boolean);
            const pct = marks.filter((m) => m.state === "entered").map((m) => (m.score / p.maxScore) * 100);
            const mean = pct.length ? r1(pct.reduce((a, b) => a + b, 0) / pct.length) : null;
            return (
              <div key={p._id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex justify-between">
                  <b className="text-sm">{p.name}</b>
                  <span className="text-xs text-slate-400">out of {p.maxScore}</span>
                </div>
                <p className="text-3xl font-bold text-orange-600">{mean === null ? "—" : `${mean}%`}<span className="text-xs text-slate-400 ml-1">mean</span></p>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-orange-500" style={{ width: `${mean || 0}%` }} />
                </div>
                <dl className="grid grid-cols-4 text-center text-xs">
                  {[
                    ["Sat", pct.length],
                    ["High", pct.length ? `${r1(Math.max(...pct))}%` : "—"],
                    ["Low", pct.length ? `${r1(Math.min(...pct))}%` : "—"],
                    ["Absent", marks.filter((m) => m.state === "absent").length],
                  ].map(([label, value]) => (
                    <div key={label}><dt className="text-slate-400">{label}</dt><dd className="font-bold">{value}</dd></div>
                  ))}
                </dl>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
