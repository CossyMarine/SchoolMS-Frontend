// src/components/admin/staff/CoverageModal.jsx
import { useEffect, useState } from "react";
import API from "../../../api/axios";

export default function CoverageModal({ onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [onlyGaps, setOnlyGaps] = useState(true);

  useEffect(() => {
    let alive = true;
    API.get("/teachers/coverage")
      .then((res) => alive && setData(res.data))
      .catch((err) => alive && setError(err.response?.data?.message || "Failed to load coverage"));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const classes = (data?.classes || [])
    .map((c) => ({ ...c, subjects: onlyGaps ? c.subjects.filter((s) => s.missing.length) : c.subjects }))
    .filter((c) => c.subjects.length);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl w-full max-w-2xl p-6 border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold">Teacher coverage</h3>
            <p className="text-xs text-slate-500">
              {data ? `${data.uncovered} of ${data.totalSubjects} class subjects have no teacher` : "Who teaches each class subject"}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        {error ? (
          <p className="text-sm text-red-600 py-8 text-center">{error}</p>
        ) : !data ? (
          <p className="text-sm text-slate-400 py-8 text-center">Loading…</p>
        ) : (
          <>
            <label className="flex items-center gap-1.5 text-xs text-slate-600 mb-4">
              <input type="checkbox" checked={onlyGaps} onChange={(e) => setOnlyGaps(e.target.checked)} className="accent-orange-500" />
              Show only gaps
            </label>

            {classes.length === 0 ? (
              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-4 py-8 text-center">
                {onlyGaps
                  ? "Every class subject has a teacher."
                  : "No subjects are assigned to any class yet. Add them under Subjects."}
              </p>
            ) : (
              <div className="space-y-4">
                {classes.map((c) => (
                  <div key={c.id} className="border border-slate-200 rounded-xl overflow-hidden">
                    <p className="bg-slate-50 px-4 py-2 text-xs font-bold">{c.name}</p>
                    <div className="divide-y divide-slate-100 text-xs">
                      {c.subjects.map((s) => (
                        <div key={s.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold">
                            {s.name}
                            {!s.isCompulsory && <span className="text-[10px] text-slate-400 font-normal"> · optional</span>}
                          </span>
                          <span className="text-right">
                            {s.teachers.length > 0 && (
                              <span className="text-slate-600">
                                {s.teachers.map((t) => `${t.name}${t.stream ? ` (${t.stream})` : ""}`).join(", ")}
                              </span>
                            )}
                            {s.missing.length > 0 && (
                              <span className="block text-red-600 font-semibold">
                                No teacher{s.missing[0] === "" ? "" : ` for ${s.missing.join(", ")}`}
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[10px] text-slate-400 mt-4">
              Fix gaps from a teacher's row in the Staff table: Teaching load (the chalkboard icon).
            </p>
          </>
        )}
      </div>
    </div>
  );
}
