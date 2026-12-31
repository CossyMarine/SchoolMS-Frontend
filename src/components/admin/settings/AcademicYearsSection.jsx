// src/components/admin/settings/AcademicYearsSection.jsx
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import CalendarEntries from "../../attendance/CalendarEntries";

const card = "bg-white rounded-xl border border-slate-200";
const lbl = "block text-[10px] font-bold uppercase text-slate-500 mb-1";
const inp =
  "w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";

const day = (d) => (d ? String(d).slice(0, 10) : "");
const fmt = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;

export default function AcademicYearsSection({ school, onChanged }) {
  const [editing, setEditing] = useState(null); // null | "new" | year object
  const years = [...(school.academicYears || [])].sort((a, b) => String(b.year).localeCompare(String(a.year)));

  const run = async (fn, ok) => {
    try {
      await fn();
      toast.success(ok);
      onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong");
    }
  };

  const makeCurrent = (y, termId) =>
    run(() => API.patch(`/settings/years/${y._id}/current`, termId ? { termId } : {}), "Current period updated");

  const remove = (y) => {
    if (!confirm(`Delete academic year ${y.year}?`)) return;
    run(() => API.delete(`/settings/years/${y._id}`), "Academic year deleted");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-bold text-sm">Academic calendar</h3>
          <p className="text-xs text-slate-500">
            Years and terms drive admissions, fee invoices and exams. The current year/term is used as the default everywhere.
          </p>
        </div>
        {editing !== "new" && (
          <button onClick={() => setEditing("new")} className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-3 py-2 rounded-lg">
            <i className="fa-solid fa-plus mr-1.5" />Add academic year
          </button>
        )}
      </div>

      {editing === "new" && (
        <YearEditor
          onCancel={() => setEditing(null)}
          onSaved={() => { setEditing(null); onChanged(); }}
        />
      )}

      {years.length === 0 && editing !== "new" && (
        <div className={`${card} p-8 text-center text-sm text-slate-500`}>
          <i className="fa-solid fa-calendar-plus text-2xl text-slate-300 mb-2 block" />
          No academic year yet. Add one so you can admit students, generate invoices and create exams.
        </div>
      )}

      {years.map((y) =>
        editing && editing._id === y._id ? (
          <YearEditor key={y._id} initial={y} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); onChanged(); }} />
        ) : (
          <div key={y._id} className={`${card} p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h4 className="font-bold">{y.year}</h4>
                {y.isCurrent && (
                  <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-emerald-50 text-emerald-700">Current year</span>
                )}
                {y.isDraft && (
                  <button
                    onClick={() => run(() => API.patch(`/settings/years/${y._id}`, {}), "Year confirmed")}
                    className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-100 text-amber-800"
                  >
                    Draft, confirm dates
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold">
                {!y.isCurrent && (
                  <button onClick={() => makeCurrent(y)} className="text-orange-600 hover:text-orange-700">Make current</button>
                )}
                <button onClick={() => setEditing(y)} className="text-slate-500 hover:text-orange-600">Edit</button>
                {!y.isCurrent && (
                  <button onClick={() => remove(y)} className="text-slate-400 hover:text-red-600">
                    <i className="fa-solid fa-trash" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 divide-y divide-slate-100 text-xs">
              {y.terms.length === 0 && <p className="py-2 text-slate-400">No terms added.</p>}
              {y.terms.map((t) => (
                <div key={t._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-semibold">{t.name}</span>
                    <span className="text-slate-500 ml-2">
                      {fmt(t.startDate) || fmt(t.endDate) ? `${fmt(t.startDate) || "?"} – ${fmt(t.endDate) || "?"}` : "No dates set"}
                    </span>
                  </div>
                  {t.isCurrent ? (
                    <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-orange-50 text-orange-600">Current term</span>
                  ) : (
                    <button onClick={() => makeCurrent(y, t._id)} className="text-[11px] font-semibold text-slate-500 hover:text-orange-600">
                      Set as current term
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )
      )}

      <CalendarEntries />
    </div>
  );
}

function YearEditor({ initial, onCancel, onSaved }) {
  const isEdit = !!initial;
  const [year, setYear] = useState(initial?.year || String(new Date().getFullYear()));
  const [terms, setTerms] = useState(
    initial?.terms?.length
      ? initial.terms.map((t) => ({ _id: t._id, name: t.name, startDate: day(t.startDate), endDate: day(t.endDate), isCurrent: !!t.isCurrent }))
      : ["Term 1", "Term 2", "Term 3"].map((name) => ({ name, startDate: "", endDate: "" }))
  );
  const [saving, setSaving] = useState(false);

  const update = (i, key, value) => setTerms((p) => p.map((t, idx) => (idx === i ? { ...t, [key]: value } : t)));

  const submit = async (e) => {
    e.preventDefault();
    if (!year.trim()) return toast.error("Enter the academic year, e.g. 2026");
    if (terms.length === 0) return toast.error("Add at least one term");
    setSaving(true);
    try {
      const payload = { year: year.trim(), terms };
      if (isEdit) await API.patch(`/settings/years/${initial._id}`, payload);
      else await API.post("/settings/years", payload);
      toast.success(isEdit ? "Academic year updated" : "Academic year added");
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save academic year");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className={`${card} p-5 border-orange-300 space-y-4`}>
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-sm">{isEdit ? `Edit ${initial.year}` : "New academic year"}</h4>
        <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-700">
          <i className="fa-solid fa-xmark text-lg" />
        </button>
      </div>

      <div className="max-w-[160px]">
        <label className={lbl}>Year</label>
        <input value={year} onChange={(e) => setYear(e.target.value)} placeholder="2026" className={inp} />
      </div>

      <div>
        <div className="hidden sm:grid grid-cols-[1fr_150px_150px_20px] gap-2 mb-1">
          <span className={lbl}>Term</span><span className={lbl}>Starts</span><span className={lbl}>Ends</span><span />
        </div>
        <div className="space-y-3 sm:space-y-2">
          {terms.map((t, i) => (
            <div key={i} className="grid grid-cols-2 sm:grid-cols-[1fr_150px_150px_20px] gap-2 items-center">
              <input value={t.name} onChange={(e) => update(i, "name", e.target.value)} placeholder="Term name" className={`${inp} col-span-2 sm:col-span-1`} />
              <input type="date" value={t.startDate} onChange={(e) => update(i, "startDate", e.target.value)} className={inp} />
              <input type="date" value={t.endDate} onChange={(e) => update(i, "endDate", e.target.value)} className={inp} />
              <button
                type="button"
                onClick={() => setTerms((p) => p.filter((_, idx) => idx !== i))}
                className="text-slate-400 hover:text-red-600 justify-self-end sm:justify-self-auto"
              >
                <i className="fa-solid fa-trash text-xs" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setTerms((p) => [...p, { name: `Term ${p.length + 1}`, startDate: "", endDate: "" }])}
          className="mt-2 text-[11px] font-semibold text-orange-600 hover:text-orange-700"
        >
          + Add term
        </button>
      </div>

      {isEdit && (
        <p className="text-[11px] text-slate-400">
          Terms already used by invoices or exams can't be renamed or removed.
        </p>
      )}

      <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-lg disabled:opacity-60">
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
