import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const input = "border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white";
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");

export default function ExamPapers() {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [componentId, setComponentId] = useState("");
  const exam = exams.find((e) => e._id === examId);

  const load = useCallback(() => API.get("/exams").then((r) => setExams(r.data.exams)).catch(fail), []);
  useEffect(() => { load(); }, [load]);

  const link = async () => {
    if (!window.confirm("Link this component to the active paper structures?")) return;
    try {
      await API.post(`/exams/${examId}/papers`, { componentId });
      await load();
      toast.success("Paper structures linked");
    } catch (err) {
      fail(err);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select className={input} value={examId} onChange={(e) => { setExamId(e.target.value); setComponentId(""); }}>
          <option value="">Choose exam…</option>
          {exams.filter((e) => e.status !== "approved").map((e) => <option key={e._id} value={e._id}>{e.name} · {e.term}</option>)}
        </select>
        <select className={input} value={componentId} onChange={(e) => setComponentId(e.target.value)}>
          <option value="">Component marked by papers…</option>
          {exam?.components.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.weight}%)</option>)}
        </select>
        <button className={`${input} font-semibold`} disabled={!componentId} onClick={link}>Link papers</button>
      </div>
      {(exam?.paperSetups || []).map((s) => (
        <div key={`${s.class}-${s.subject}`} className="bg-white border border-slate-200 rounded-xl p-3 text-xs">
          <b>{s.className} · {s.subjectName}</b> (v{s.version})
          <p className="text-slate-500">{s.papers.map((p) => `${p.name} /${p.maxScore}`).join(" · ")}</p>
        </div>
      ))}
    </div>
  );
}
