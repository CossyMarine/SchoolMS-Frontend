import { useEffect, useState } from "react";
import API from "../../../api/axios";
import { Chip } from "./examKit";

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const barColor = (v) => (v >= 70 ? "bg-emerald-500" : v >= 50 ? "bg-orange-400" : "bg-red-500");

export default function ExamResultsModal({ examId, onClose, onApprove }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [classId, setClassId] = useState("");
  const [approving, setApproving] = useState(false);

  useEffect(() => {
    let alive = true;
    API.get(`/exams/${examId}/summary`)
      .then((res) => {
        if (!alive) return;
        setData(res.data);
        setClassId(res.data.classes[0]?.id || "");
      })
      .catch((err) => alive && setError(err.response?.data?.message || "Failed to load results"));
    return () => { alive = false; };
  }, [examId]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const exam = data?.exam;
  const cls = data?.classes.find((c) => c.id === classId);
  const approved = exam?.status === "approved";
  const unranked = cls?.students.filter((s) => !s.rank).length || 0;

  const exportCsv = () => {
    const rows = [
      ["Rank", "Admission No", "Name", "Subjects", "Mean %", "Grade", "Points"],
      ...cls.students.map((s) => [s.rank, s.admissionNumber, s.name, s.subjects, s.mean, s.grade, s.points]),
    ];
    const csv = rows.map((r) => r.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exam.name} - ${cls.name}.csv`.replace(/[\\/:*?"<>|]/g, "-");
    a.click();
    URL.revokeObjectURL(url);
  };

  const approve = async () => {
    setApproving(true);
    await onApprove(exam);
    setApproving(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <div className="bg-white w-full max-w-2xl rounded-t-2xl sm:rounded-2xl p-5 max-h-[92vh] overflow-y-auto space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">{exam?.name || "Results"}</h3>
            {exam && <p className="text-xs text-slate-500">{exam.academicYear} · {exam.term}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="text-slate-400"><i className="fa-solid fa-xmark text-xl" /></button>
        </div>

        {error && <p className="text-sm text-red-600 text-center">{error}</p>}
        {!data && !error && <p className="text-sm text-slate-400 text-center py-8">Loading…</p>}

        {data && (
          <div className="flex flex-wrap gap-2">
            {data.classes.map((c) => <Chip key={c.id} on={c.id === classId} onClick={() => setClassId(c.id)}>{c.name}</Chip>)}
          </div>
        )}

        {cls && (
          <>
            <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <b>{cls.entered} of {cls.expected} results complete</b>
                <span>Class mean: <b>{cls.mean === null ? "—" : `${cls.mean}%`}</b></span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500" style={{ width: `${cls.progress || 0}%` }} />
              </div>
              {unranked > 0 && <p className="text-amber-700">{unranked} student(s) are not ranked because a subject is missing or they were absent.</p>}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-bold">Subject means</p>
              {cls.subjects.map((s) => (
                <div key={s.id} className="flex items-center gap-3 text-xs">
                  <span className="w-28 truncate">{s.name}</span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${barColor(s.mean)}`} style={{ width: `${s.mean || 0}%` }} />
                  </div>
                  <b className="w-12 text-right">{s.mean}%</b>
                </div>
              ))}
              {!cls.subjects.length && <p className="text-xs text-slate-400">No marks entered yet.</p>}
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <p className="text-sm font-bold">Student ranking</p>
                {cls.students.length > 0 && <Chip onClick={exportCsv}>Export CSV</Chip>}
              </div>
              {cls.students.map((s) => (
                <div key={s.id} className="flex items-center gap-3 border border-slate-200 rounded-xl p-3 text-xs">
                  <b className="w-8 text-center text-base text-orange-600">{s.rank ?? "—"}</b>
                  <div className="flex-1">
                    <b>{s.name}</b>
                    <span className="block text-slate-400">{s.admissionNumber} · {s.subjects} subjects{s.pending ? ` · ${s.pending} pending` : ""}</span>
                  </div>
                  <b>{s.mean}% · {s.grade || "—"}</b>
                </div>
              ))}
            </div>
          </>
        )}

        {data && !approved && (
          <button onClick={approve} disabled={approving} className="w-full bg-emerald-600 text-white text-sm font-bold py-3 rounded-xl disabled:opacity-60">
            {approving ? "Approving…" : "Approve and lock results"}
          </button>
        )}
        {approved && <p className="text-center text-sm font-semibold text-emerald-700">Approved and locked</p>}
      </div>
    </div>
  );
}
