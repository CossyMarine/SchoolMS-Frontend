// src/components/admin/ExamResultsModal.jsx
import { useEffect, useState } from "react";
import API from "../../../api/axios";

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

  const exportCsv = () => {
    const header = "Rank,Admission No,Name,Subjects,Mean %,Grade\n";
    const body = cls.students
      .map((s) => [s.rank, s.admissionNumber, s.name, s.subjects, s.mean, s.grade].map(csvCell).join(","))
      .join("\n");
    const url = window.URL.createObjectURL(new Blob([header + body], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exam.name} - ${cls.name}.csv`.replace(/[\\/:*?"<>|]/g, "-");
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleApprove = async () => {
    setApproving(true);
    await onApprove(exam);
    setApproving(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl w-full max-w-2xl p-6 border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700">
          <i className="fa-solid fa-xmark text-xl" />
        </button>

        {error ? (
          <p className="text-sm text-red-600 py-8 text-center">{error}</p>
        ) : !data ? (
          <p className="text-sm text-slate-400 py-10 text-center">Loading…</p>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 pr-8">
              <div>
                <h3 className="text-lg font-bold">{exam.name}</h3>
                <p className="text-xs text-slate-500">
                  {exam.academicYear} · {exam.term} ·{" "}
                  {exam.components.map((c) => `${c.name} ${c.weight}%`).join(" · ")}
                </p>
              </div>
              {approved ? (
                <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-emerald-50 text-emerald-700">
                  <i className="fa-solid fa-lock mr-1" />Approved
                </span>
              ) : (
                <button
                  onClick={handleApprove}
                  disabled={approving}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 rounded-lg disabled:opacity-60"
                >
                  <i className="fa-solid fa-circle-check mr-1" />{approving ? "Approving…" : "Approve & lock"}
                </button>
              )}
            </div>

            {/* class pills */}
            <div className="flex flex-wrap gap-2 mt-4">
              {data.classes.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setClassId(c.id)}
                  className={`px-3 py-1.5 rounded-full border text-xs font-semibold ${
                    c.id === classId ? "bg-orange-500 border-orange-500 text-white" : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            {cls && (
              <div className="mt-5 space-y-5">
                {/* entry progress */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Marks entry</span>
                    <span className="text-slate-500">Class mean: <b className="text-slate-800">{cls.mean === null ? "—" : `${cls.mean}%`}</b></span>
                  </div>
                  {cls.progress === null ? (
                    <p className="text-[11px] text-slate-500 mt-2">
                      {cls.subjectsAssigned === 0
                        ? "No subjects are assigned to this class yet, so progress can't be measured."
                        : "No active students in this class."}
                    </p>
                  ) : (
                    <>
                      <div className="h-2 bg-slate-200 rounded-full overflow-hidden mt-2">
                        <div className={`h-full ${cls.progress === 100 ? "bg-emerald-500" : "bg-orange-400"}`} style={{ width: `${cls.progress}%` }} />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1.5">
                        {cls.entered} of {cls.expected} marks entered ({cls.progress}%) · {cls.activeStudents} students × {cls.subjectsAssigned} subjects
                      </p>
                      {!approved && cls.progress < 100 && (
                        <p className="text-[11px] text-amber-700 mt-1">
                          <i className="fa-solid fa-triangle-exclamation mr-1" />Some marks are still missing — approving locks the exam as it stands.
                        </p>
                      )}
                    </>
                  )}
                </div>

                {/* subject means */}
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-500 mb-2">Subject means</p>
                  {cls.subjects.length === 0 ? (
                    <p className="text-xs text-slate-400">No marks entered yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {cls.subjects.map((s) => (
                        <div key={s.id} className="flex items-center gap-3 text-xs">
                          <span className="w-32 truncate">{s.name}</span>
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className={`h-full ${barColor(s.mean)}`} style={{ width: `${Math.min(100, s.mean)}%` }} />
                          </div>
                          <span className="w-12 text-right font-semibold">{s.mean}%</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* ranking */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[11px] font-bold uppercase text-slate-500">Student ranking</p>
                    {cls.students.length > 0 && (
                      <button onClick={exportCsv} className="text-[11px] font-semibold text-orange-600 hover:text-orange-700">
                        <i className="fa-solid fa-file-csv mr-1" />Export CSV
                      </button>
                    )}
                  </div>
                  {cls.students.length === 0 ? (
                    <p className="text-xs text-slate-400">No marks entered yet.</p>
                  ) : (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="max-h-64 overflow-y-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-slate-500 uppercase sticky top-0">
                            <tr>
                              <th className="px-4 py-2 w-12">#</th>
                              <th className="px-4 py-2">Student</th>
                              <th className="px-4 py-2">Subjects</th>
                              <th className="px-4 py-2 text-right">Mean</th>
                              <th className="px-4 py-2 text-right">Grade</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {cls.students.map((s) => (
                              <tr key={s.id}>
                                <td className="px-4 py-2 font-semibold text-slate-500">{s.rank}</td>
                                <td className="px-4 py-2">
                                  <b>{s.name}</b>
                                  <span className="block text-[10px] font-mono text-slate-400">{s.admissionNumber}</span>
                                </td>
                                <td className="px-4 py-2">{s.subjects}</td>
                                <td className="px-4 py-2 text-right font-semibold">{s.mean}%</td>
                                <td className="px-4 py-2 text-right">{s.grade}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
