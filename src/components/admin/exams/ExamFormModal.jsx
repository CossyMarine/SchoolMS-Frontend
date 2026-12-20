// src/components/admin/ExamFormModal.jsx
import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500 disabled:bg-slate-100 disabled:text-slate-500";

const PRESETS = [
  { label: "End term only", rows: [["End Term", 100]] },
  { label: "CAT 30% + End term 70%", rows: [["CAT 1", 30], ["End Term", 70]] },
  { label: "2 CATs + End term", rows: [["CAT 1", 15], ["CAT 2", 15], ["End Term", 70]] },
];

export default function ExamFormModal({ exam, classes, school, onClose, onSaved }) {
  const isEdit = !!exam;
  // components are weighted against marks, so they freeze once marks exist
  const locked = isEdit && (exam.stats?.resultsCount || 0) > 0;

  const years = useMemo(
    () => [...(school?.academicYears || [])].sort((a, b) => String(b.year).localeCompare(String(a.year))),
    [school]
  );
  const termsOf = (yr) => years.find((y) => y.year === yr)?.terms || [];
  const defaultTerm = (yr) => {
    const ts = termsOf(yr);
    return (ts.find((t) => t.isCurrent) || ts[0])?.name || "";
  };

  const initialYear = exam?.academicYear || years.find((y) => y.isCurrent)?.year || years[0]?.year || "";

  const [name, setName] = useState(exam?.name || "");
  const [academicYear, setAcademicYear] = useState(initialYear);
  const [term, setTerm] = useState(exam?.term || defaultTerm(initialYear));
  const [classIds, setClassIds] = useState(exam?.classes?.map((c) => c._id || c) || []);
  const [components, setComponents] = useState(
    exam?.components?.length
      ? exam.components.map((c) => ({ name: c.name, weight: c.weight, maxScore: c.maxScore }))
      : [{ name: "End Term", weight: 100, maxScore: 100 }]
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const termOptions = termsOf(academicYear).map((t) => t.name);
  if (term && !termOptions.includes(term)) termOptions.push(term); // keep a legacy value selectable

  const totalWeight = Math.round(components.reduce((a, c) => a + (Number(c.weight) || 0), 0) * 100) / 100;

  const toggleClass = (id) =>
    setClassIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const updateComp = (i, key, value) =>
    setComponents((prev) => prev.map((c, idx) => (idx === i ? { ...c, [key]: value } : c)));

  const fail = (msg) => { setError(msg); toast.error(msg); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return fail("Give the exam a name");
    if (!academicYear || !term) return fail("Choose an academic year and term");
    if (classIds.length === 0) return fail("Select at least one class");
    if (!locked) {
      if (components.some((c) => !c.name.trim())) return fail("Every component needs a name");
      if (totalWeight !== 100) return fail(`Component weights must total 100 (currently ${totalWeight})`);
    }

    const payload = { name: name.trim(), academicYear, term, classes: classIds };
    if (!locked) {
      payload.components = components.map((c) => ({
        name: c.name.trim(),
        weight: Number(c.weight),
        maxScore: Number(c.maxScore) || 100,
      }));
    }

    setSaving(true);
    try {
      if (isEdit) await API.patch(`/exams/${exam._id}`, payload);
      else await API.post("/exams", payload);
      toast.success(isEdit ? "Exam updated" : "Exam created");
      onSaved();
      onClose();
    } catch (err) {
      fail(err.response?.data?.message || "Failed to save exam");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold">{isEdit ? "Edit exam" : "Create exam"}</h3>
            <p className="text-xs text-slate-500">Teachers enter marks per subject against these components.</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        {years.length === 0 ? (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg px-3 py-3">
            No academic year exists yet. Add one under <b>Settings → Academic calendar</b>, then come back.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2">
                <i className="fa-solid fa-circle-exclamation mr-1.5" />{error}
              </div>
            )}

            <div>
              <label className={lbl}>Exam name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mid-Term Exams" className={inp} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={lbl}>Academic year</label>
                <select
                  value={academicYear}
                  onChange={(e) => { setAcademicYear(e.target.value); setTerm(defaultTerm(e.target.value)); }}
                  className={inp}
                >
                  {years.map((y) => <option key={y._id} value={y.year}>{y.year}</option>)}
                </select>
              </div>
              <div>
                <label className={lbl}>Term</label>
                <select value={term} onChange={(e) => setTerm(e.target.value)} className={inp}>
                  {termOptions.length === 0 && <option value="">No terms in this year</option>}
                  {termOptions.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className={`${lbl} mb-0`}>Classes sitting this exam</label>
                <div className="text-[11px] font-semibold text-orange-600 space-x-3">
                  <button type="button" onClick={() => setClassIds(classes.map((c) => c._id))}>All</button>
                  <button type="button" onClick={() => setClassIds([])}>None</button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {classes.length === 0 && <p className="text-xs text-slate-400">No classes created yet.</p>}
                {classes.map((c) => {
                  const on = classIds.includes(c._id);
                  return (
                    <button
                      type="button"
                      key={c._id}
                      onClick={() => toggleClass(c._id)}
                      className={`px-3 py-1.5 rounded-full border text-xs font-semibold ${
                        on ? "bg-orange-500 border-orange-500 text-white" : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3">
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Assessment components</label>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${totalWeight === 100 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
                  Total {totalWeight}%
                </span>
              </div>

              {locked ? (
                <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  Marks are already entered, so components are locked:{" "}
                  {exam.components.map((c) => `${c.name} ${c.weight}%`).join(" · ")}
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {PRESETS.map((p) => (
                      <button
                        type="button"
                        key={p.label}
                        onClick={() => setComponents(p.rows.map(([n, w]) => ({ name: n, weight: w, maxScore: 100 })))}
                        className="text-[11px] font-semibold px-2.5 py-1 border border-slate-300 rounded-lg hover:bg-slate-50"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-[1fr_64px_64px_20px] gap-2 text-[10px] font-bold uppercase text-slate-500 mb-1">
                    <span>Name</span><span>Weight %</span><span>Out of</span><span />
                  </div>
                  <div className="space-y-2">
                    {components.map((c, i) => (
                      <div key={i} className="grid grid-cols-[1fr_64px_64px_20px] gap-2 items-center">
                        <input value={c.name} onChange={(e) => updateComp(i, "name", e.target.value)} placeholder="e.g. CAT 1" className={inp} />
                        <input type="number" min="1" max="100" value={c.weight} onChange={(e) => updateComp(i, "weight", e.target.value)} className={inp} />
                        <input type="number" min="1" value={c.maxScore} onChange={(e) => updateComp(i, "maxScore", e.target.value)} className={inp} />
                        {components.length > 1 ? (
                          <button type="button" onClick={() => setComponents((p) => p.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-600">
                            <i className="fa-solid fa-trash text-xs" />
                          </button>
                        ) : <span />}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setComponents((p) => [...p, { name: "", weight: 0, maxScore: 100 }])}
                    className="mt-2 text-[11px] font-semibold text-orange-600 hover:text-orange-700"
                  >
                    + Add component
                  </button>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-lg disabled:opacity-60">
                {saving ? "Saving…" : isEdit ? "Save changes" : "Create exam"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
