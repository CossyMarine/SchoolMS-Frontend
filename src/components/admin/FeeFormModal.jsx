// src/components/admin/fees/FeeFormModal.jsx — create / edit one fee
import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { btn, btnO, inp, lbl, kes, errMsg, Modal, Field } from "./shared";
import { periodsOf } from "./FeeSetupModals";
import AudiencePicker from "./AudiencePicker";
import Select from "../../ui/Select";

const COMPONENT_PRESETS = ["Tuition", "PE & Sports", "Meals", "Activity", "Library", "ICT / Computer", "Medical", "Maintenance", "Development", "Exams", "Boarding", "Transport"];
const EXTRA_PRESETS = [
  { name: "Remedial", frequency: "term", optional: true },
  { name: "RIM papers", frequency: "term", optional: false },
  { name: "Tour / trip", frequency: "year", optional: true },
  { name: "Transport", frequency: "month", optional: true },
  { name: "Lunch", frequency: "month", optional: true },
  { name: "Uniform", frequency: "year", optional: true },
  { name: "Exam fee", frequency: "term", optional: false },
];
const FREQS = [
  ["term", "Per term", "Different amount each term (e.g. 21,000 / 12,000 / 7,000)"],
  ["month", "Monthly", "A monthly rate, billed each term as rate × months in the term"],
  ["year", "Once a year", "One amount, billed in a single term"],
];
const num = (v) => Number(v) || 0;

// spread an annual total across terms; front-loaded 50/30/20 for three terms, otherwise even
function splitAnnual(total, terms, frontLoaded) {
  const w = frontLoaded && terms.length === 3 ? [0.5, 0.3, 0.2] : terms.map(() => 1 / terms.length);
  const parts = w.map((x) => Math.round((total * x) / 100) * 100);
  parts[0] += total - parts.reduce((a, b) => a + b, 0);
  return Object.fromEntries(terms.map((t, i) => [t, String(parts[i])]));
}

export default function FeeFormModal({ fee, category = "core", school, classes, onClose, onSaved }) {
  const edit = !!fee;
  const { periods, current } = useMemo(() => periodsOf(school), [school]);
  const currentYear = current?.year || periods[0]?.year || "";
  const years = [...new Set(periods.map((p) => p.year))];

  const [f, setF] = useState(() => ({
    category: fee?.category || category,
    name: fee?.name || "",
    code: fee?.code || "",
    frequency: fee?.frequency || "term",
    isDefault: fee ? fee.isDefault : true,
    academicYear: fee?.academicYear || currentYear,
    optional: !!fee?.optional,
    amounts: Object.fromEntries((fee?.termAmounts || []).map((t) => [t.termName, String(t.amount)])),
    annual: "",
    amount: fee?.amount ? String(fee.amount) : "",
    billTerm: fee?.billTerm || "",
    classIds: fee?.classIds || [],
    audience: fee?.audience,
    useComp: !!fee?.components?.length,
    comps: (fee?.components || []).map((c) => ({ name: c.name, amount: String(c.amount) })),
    start: "next",
    note: "",
  }));
  const [saving, setSaving] = useState(false);
  const set = (patch) => setF((p) => ({ ...p, ...patch }));

  const yr = f.isDefault ? currentYear : f.academicYear;
  const terms = periods.filter((p) => p.year === yr).map((p) => p.term);
  const basis = f.frequency === "term" ? terms.reduce((s, t) => s + num(f.amounts[t]), 0) : num(f.amount);
  const compSum = f.comps.reduce((s, c) => s + num(c.amount), 0);
  const isExtra = f.category === "extra";

  const toggleClass = (id) => set({ classIds: f.classIds.includes(id) ? f.classIds.filter((x) => x !== id) : [...f.classIds, id] });
  const addComp = (name = "") => f.comps.some((c) => c.name.toLowerCase() === name.toLowerCase() && name) || set({ comps: [...f.comps, { name, amount: "" }] });
  const setComp = (i, patch) => set({ comps: f.comps.map((c, x) => (x === i ? { ...c, ...patch } : c)) });

  const submit = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return toast.error("Give the fee a name");
    if (!(basis > 0)) return toast.error("Enter the fee amount");
    if (f.useComp && f.comps.length && compSum !== basis) return toast.error(`Breakdown adds up to ${kes(compSum)} but the fee is ${kes(basis)}`);
    const body = {
      category: f.category, name: f.name, code: f.code, frequency: f.frequency, isDefault: f.isDefault,
      academicYear: f.isDefault ? "" : f.academicYear, optional: isExtra && f.optional, classIds: f.classIds,
      termAmounts: f.frequency === "term" ? terms.map((t) => ({ termName: t, amount: num(f.amounts[t]) })) : [],
      amount: f.frequency === "term" ? 0 : num(f.amount),
      billTerm: f.frequency === "year" ? f.billTerm : "",
      components: f.useComp ? f.comps.map((c) => ({ name: c.name, amount: num(c.amount) })) : [],
      start: f.start, note: f.note, audience: f.audience,
    };
    setSaving(true);
    try {
      const r = edit ? await API.patch(`/fees/structures/${fee.id}`, body) : await API.post("/fees/structures", body);
      if (edit) toast.success(r.data.changed ? "Fee updated — applies to future billing" : "No changes to save");
      else toast.success(r.data.billed?.lines ? `Fee added and ${r.data.billed.lines} lines billed (${kes(r.data.billed.amount)})` : "Fee added");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Failed to save fee"));
    } finally {
      setSaving(false);
    }
  };

  const past = periods.filter((p) => current && p.ordinal < current.ordinal);

  return (
    <Modal wide onClose={onClose} title={edit ? `Edit ${fee.name}` : isExtra ? "New extra charge" : "New school fee"}
      subtitle={edit ? "Changes apply to future billing. Invoices already issued keep their amounts." : isExtra ? "Remedial, RIM papers, tours, transport… optional or for selected classes." : "The main fee every student in the chosen classes pays."}>
      <form onSubmit={submit} className="space-y-4">
        {!edit && isExtra && (
          <div className="flex flex-wrap gap-1.5">
            <span className={`${lbl} w-full`}>Quick start</span>
            {EXTRA_PRESETS.map((p) => (
              <button type="button" key={p.name} onClick={() => set({ name: p.name, frequency: p.frequency, optional: p.optional })}
                className="px-2.5 py-1 rounded-full border border-slate-300 hover:bg-orange-50 hover:border-orange-400">{p.name}</button>
            ))}
          </div>
        )}

        <div className="grid sm:grid-cols-[1fr_110px] gap-3">
          <Field label="Name"><input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder={isExtra ? "e.g. Remedial" : "e.g. School fees"} className={inp} /></Field>
          <Field label="Code"><input value={f.code} maxLength={8} onChange={(e) => set({ code: e.target.value })} className={`${inp} uppercase`} /></Field>
        </div>

        <div>
          <span className={lbl}>How is it charged?</span>
          <div className="grid sm:grid-cols-3 gap-2 mt-1">
            {FREQS.map(([k, t, d]) => (
              <button type="button" key={k} onClick={() => set({ frequency: k })}
                className={`text-left rounded-lg border p-3 ${f.frequency === k ? "border-orange-400 ring-2 ring-orange-200 bg-orange-50/40" : "border-slate-200 hover:bg-slate-50"}`}>
                <p className="font-bold">{t}</p><p className="text-[10px] text-slate-500 mt-0.5">{d}</p>
              </button>
            ))}
          </div>
        </div>

        {f.frequency === "term" ? (
          <div className="rounded-lg border border-slate-200 p-3 space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Annual total (auto-split)">
                <input type="number" min="0" value={f.annual} onChange={(e) => set({ annual: e.target.value })} placeholder="e.g. 40000" className={`${inp} w-36`} />
              </Field>
              <button type="button" className={btn} disabled={!terms.length || !(num(f.annual) > 0)} onClick={() => set({ amounts: splitAnnual(num(f.annual), terms, false) })}>Split evenly</button>
              <button type="button" className={btn} disabled={terms.length !== 3 || !(num(f.annual) > 0)} onClick={() => set({ amounts: splitAnnual(num(f.annual), terms, true) })}>50 / 30 / 20</button>
              <span className="ml-auto text-sm">Annual total <b>{kes(basis)}</b></span>
            </div>
            {terms.length === 0 ? (
              <p className="text-amber-700">No terms found. Add an academic year with terms in Settings → Academic calendar.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {terms.map((t) => (
                  <Field key={t} label={t}><input type="number" min="0" value={f.amounts[t] || ""} onChange={(e) => set({ amounts: { ...f.amounts, [t]: e.target.value } })} className={inp} /></Field>
                ))}
              </div>
            )}
            <p className="text-slate-400">Terms come from the academic calendar{f.isDefault ? ` of ${currentYear}; a default fee is matched to each later year by term name` : ` of ${f.academicYear}`}.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={f.frequency === "month" ? "Monthly amount (KES)" : "Amount (KES)"}><input type="number" min="0" value={f.amount} onChange={(e) => set({ amount: e.target.value })} className={inp} /></Field>
            {f.frequency === "year" && (
              <Field label="Billed in term">
                <Select value={f.billTerm} onChange={(e) => set({ billTerm: e.target.value })} className={inp}>
                  <option value="">First term of the year</option>
                  {terms.map((t) => <option key={t}>{t}</option>)}
                </Select>
              </Field>
            )}
          </div>
        )}

        <div className="rounded-lg border border-slate-200 p-3 space-y-2">
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={f.useComp} onChange={(e) => set({ useComp: e.target.checked })} />
            Break this fee down (optional) — e.g. Tuition, PE, Meals
          </label>
          {f.useComp && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {COMPONENT_PRESETS.map((p) => (
                  <button type="button" key={p} onClick={() => addComp(p)} className="px-2 py-0.5 rounded-full border border-slate-300 hover:bg-orange-50">+ {p}</button>
                ))}
                <button type="button" onClick={() => addComp("")} className="px-2 py-0.5 rounded-full border border-orange-400 text-orange-600">+ Custom</button>
              </div>
              {f.comps.map((c, i) => (
                <div key={i} className="grid grid-cols-[1fr_130px_20px] gap-2 items-center">
                  <input value={c.name} onChange={(e) => setComp(i, { name: e.target.value })} placeholder="Name" className={inp} />
                  <input type="number" min="0" value={c.amount} onChange={(e) => setComp(i, { amount: e.target.value })} placeholder="Amount" className={inp} />
                  <button type="button" onClick={() => set({ comps: f.comps.filter((_, x) => x !== i) })} className="text-slate-400 hover:text-red-600"><i className="fa-solid fa-trash" /></button>
                </div>
              ))}
              <p className={compSum === basis ? "text-emerald-600" : "text-red-600"}>
                Allocated {kes(compSum)} of {kes(basis)}{compSum !== basis && ` — ${kes(Math.abs(basis - compSum))} ${compSum < basis ? "left" : "over"}`}
              </p>
              <p className="text-slate-400">Each term's charge is split in the same proportions on the invoice.</p>
            </>
          )}
        </div>

        <div>
          <span className={lbl}>Who pays?</span>
          <div className="flex flex-wrap gap-1.5 mt-1">
            <button type="button" onClick={() => set({ classIds: [] })}
              className={`px-2.5 py-1 rounded-full border ${!f.classIds.length ? "bg-orange-500 border-orange-500 text-white" : "border-slate-300"}`}>All classes</button>
            {classes.map((c) => (
              <button type="button" key={c._id} onClick={() => toggleClass(c._id)}
                className={`px-2.5 py-1 rounded-full border ${f.classIds.includes(c._id) ? "bg-orange-500 border-orange-500 text-white" : "border-slate-300 hover:bg-slate-50"}`}>{c.name}</button>
            ))}
          </div>
          {isExtra && (
            <label className="flex items-center gap-2 mt-2">
              <input type="checkbox" checked={f.optional} onChange={(e) => set({ optional: e.target.checked })} />
              Optional — only students you opt in are charged
            </label>
          )}
          {!isExtra && <p className="text-slate-400 mt-1">Charged to everyone in these classes. You can exclude individual students afterwards.</p>}
        </div>

        {!edit && (
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <span className={lbl}>Runs</span>
              <label className="flex items-start gap-2 mt-1"><input type="radio" checked={f.isDefault} onChange={() => set({ isDefault: true })} className="mt-0.5" />
                <span><b>Default</b> — continues every academic year and survives rollover</span></label>
              <label className="flex items-start gap-2 mt-1"><input type="radio" checked={!f.isDefault} onChange={() => set({ isDefault: false })} className="mt-0.5" />
                <span><b>This year only</b></span></label>
              {!f.isDefault && (
                <Select value={f.academicYear} onChange={(e) => set({ academicYear: e.target.value })} className={`${inp} mt-1`}>{years.map((y) => <option key={y}>{y}</option>)}</Select>
              )}
            </div>
            <Field label="Start billing from">
              <Select value={f.start} onChange={(e) => set({ start: e.target.value })} className={inp}>
                <option value="next">Next term (recommended)</option>
                {current && <option value="current">Current term — {current.term} {current.year} (bill now)</option>}
                {past.map((p) => <option key={p.key} value={p.key}>{p.term} {p.year} — as arrears</option>)}
              </Select>
              <p className="text-slate-400 mt-1 font-normal">“As arrears” adds it to students already billed that term, so it shows as brought-forward.</p>
            </Field>
          </div>
        )}
        <AudiencePicker value={f.audience} classes={classes} onChange={(audience) => set({ audience })} />

        {edit && <Field label="Note for the history (optional)"><input value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="e.g. Board approved 2027 increase" className={inp} /></Field>}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <button type="button" onClick={onClose} className={btn}>Cancel</button>
          <button type="submit" disabled={saving} className={btnO}>{saving ? "Saving…" : edit ? "Save changes" : "Add fee"}</button>
        </div>
      </form>
    </Modal>
  );
}
