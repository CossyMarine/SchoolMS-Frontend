import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip } from "./examKit";

const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp = "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";
const COLORS = ["bg-orange-500", "bg-sky-500", "bg-emerald-500", "bg-violet-500"];
const PRESETS = [
  { label: "End term only", rows: [["End Term", 100]] },
  { label: "CAT 30 + End term 70", rows: [["CAT 1", 30], ["End Term", 70]] },
  { label: "2 CATs + End term", rows: [["CAT 1", 15], ["CAT 2", 15], ["End Term", 70]] },
];

export default function ExamFormModal({ exam, classes, school, onClose, onSaved }) {
  const isEdit = !!exam;
  const locked = isEdit && (exam.stats?.resultsCount || 0) > 0;
  const hasPapers = !!exam?.paperSetups?.length;

  const years = useMemo(
    () => [...(school?.academicYears || [])].sort((a, b) => String(b.year).localeCompare(String(a.year))),
    [school]
  );
  const termsOf = (yr) => years.find((y) => y.year === yr)?.terms || [];
  const defaultTerm = (yr) => {
    const list = termsOf(yr);
    return (list.find((t) => t.isCurrent) || list[0])?.name || "";
  };
  const firstYear = exam?.academicYear || years.find((y) => y.isCurrent)?.year || years[0]?.year || "";

  const [name, setName] = useState(exam?.name || "");
  const [academicYear, setAcademicYear] = useState(firstYear);
  const [term, setTerm] = useState(exam?.term || defaultTerm(firstYear));
  const [classIds, setClassIds] = useState(exam?.classes?.map((c) => c._id || c) || []);
  const [parts, setParts] = useState(
    exam?.components?.length
      ? exam.components.map((c) => ({ name: c.name, weight: c.weight, maxScore: c.maxScore, usesPapers: !!c.usesPapers }))
      : [{ name: "End Term", weight: 100, maxScore: 100, usesPapers: false }]
  );
  const [saving, setSaving] = useState(false);

  const termNames = termsOf(academicYear).map((t) => t.name);
  if (term && !termNames.includes(term)) termNames.push(term);
  const total = Math.round(parts.reduce((t, p) => t + (Number(p.weight) || 0), 0) * 100) / 100;

  const toggle = (id) => setClassIds((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const update = (i, key, value) => setParts((list) => list.map((p, j) => (j === i ? { ...p, [key]: value } : p)));
  const usePreset = (rows) =>
    setParts(rows.map(([n, weight], i) => ({ name: n, weight, maxScore: 100, usesPapers: hasPapers && i === rows.length - 1 })));

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error("Give the exam a name");
    if (!academicYear || !term) return toast.error("Choose an academic year and term");
    if (!classIds.length) return toast.error("Select at least one class");
    const payload = { name: name.trim(), academicYear, term, classes: classIds };
    if (!locked) {
      if (parts.some((p) => !p.name.trim())) return toast.error("Every mark part needs a name");
      if (total !== 100) return toast.error(`The mark parts must total 100% (now ${total}%)`);
      if (hasPapers && !parts.some((p) => p.usesPapers)) return toast.error("Choose which part is marked by papers");
      payload.components = parts.map((p) => ({ ...p, name: p.name.trim(), weight: Number(p.weight), maxScore: Number(p.maxScore) || 100 }));
    }
    setSaving(true);
    try {
      if (isEdit) await API.patch(`/exams/${exam._id}`, payload);
      else await API.post("/exams", payload);
      toast.success(isEdit ? "Exam updated" : "Exam created");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save exam");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-lg p-6 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <h3 className="text-lg font-bold">{isEdit ? "Edit exam" : "Create exam"}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        {!years.length ? (
          <p className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg p-3">
            Add an academic year under Settings → Academic calendar first.
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className={lbl}>Exam name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Mid-Term Exams" className={inp} />
            </div>

            <div>
              <label className={lbl}>Academic year and term</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {years.map((y) => (
                  <Chip key={y.year} on={y.year === academicYear} onClick={() => { setAcademicYear(y.year); setTerm(defaultTerm(y.year)); }}>{y.year}</Chip>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {termNames.map((t) => <Chip key={t} on={t === term} onClick={() => setTerm(t)}>{t}</Chip>)}
              </div>
            </div>

            <div>
              <label className={lbl}>Classes sitting</label>
              <div className="flex flex-wrap gap-2">
                {classes.map((c) => <Chip key={c._id} on={classIds.includes(c._id)} onClick={() => toggle(c._id)}>{c.name}</Chip>)}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-3">
              <div className="flex justify-between">
                <label className={lbl}>How the final mark is made up</label>
                <span className={`text-[11px] font-bold ${total === 100 ? "text-emerald-700" : "text-red-600"}`}>Total {total}%</span>
              </div>
              <div className="flex h-3 rounded-full overflow-hidden bg-slate-100">
                {parts.map((p, i) => (
                  <div key={i} className={COLORS[i % COLORS.length]} style={{ width: `${Math.max(0, Number(p.weight) || 0)}%` }} />
                ))}
              </div>

              {locked ? (
                <p className="text-xs text-slate-500">
                  Marks are already entered, so this is locked: {exam.components.map((c) => `${c.name} ${c.weight}%`).join(" · ")}
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {PRESETS.map((p) => <Chip key={p.label} onClick={() => usePreset(p.rows)}>{p.label}</Chip>)}
                  </div>
                  {parts.map((p, i) => (
                    <div key={i} className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="grid grid-cols-[1fr_72px_72px] gap-2">
                        <label className="text-[10px] text-slate-500">Name<input value={p.name} onChange={(e) => update(i, "name", e.target.value)} className={inp} /></label>
                        <label className="text-[10px] text-slate-500">Weight %<input type="number" min="1" max="100" value={p.weight} onChange={(e) => update(i, "weight", e.target.value)} className={inp} /></label>
                        <label className="text-[10px] text-slate-500">Out of<input type="number" min="1" value={p.maxScore} onChange={(e) => update(i, "maxScore", e.target.value)} className={inp} /></label>
                      </div>
                      <div className="flex justify-between items-center gap-2">
                        {hasPapers ? (
                          <Chip on={p.usesPapers} onClick={() => setParts((list) => list.map((x, j) => ({ ...x, usesPapers: j === i })))}>Marked by papers</Chip>
                        ) : <span />}
                        {parts.length > 1 && (
                          <button type="button" onClick={() => setParts((list) => list.filter((_, j) => j !== i))} className="text-xs font-semibold text-red-600">Remove</button>
                        )}
                      </div>
                    </div>
                  ))}
                  <button type="button" onClick={() => setParts((list) => [...list, { name: "", weight: 0, maxScore: 100, usesPapers: false }])} className="text-xs font-semibold text-orange-600">
                    + Add mark part
                  </button>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Chip onClick={onClose}>Cancel</Chip>
              <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-bold bg-orange-500 text-white rounded-full disabled:opacity-60">
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
