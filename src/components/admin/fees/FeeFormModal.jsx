// src/components/admin/fees/FeeFormModal.jsx — create / edit one school fee or extra charge
import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { btn, btnO, inp, lbl, kes, errMsg, Modal, Field } from "./shared";
import { periodsOf } from "./FeeSetupModals";
import AudiencePicker from "./AudiencePicker";
import Select from "../../ui/Select";

const COMPONENT_PRESETS = ["Tuition", "PE & Sports", "Meals", "Activity", "Library", "ICT / Computer", "Medical", "Maintenance", "Development", "Exams", "Boarding", "Transport"];
const EXTRA_PRESETS = [
  { name: "Tour / trip", frequency: "year", optional: true },
  { name: "Remedial", frequency: "term", optional: true },
  { name: "RIM papers", frequency: "term", optional: false },
  { name: "Transport", frequency: "month", optional: true },
  { name: "Lunch", frequency: "month", optional: true },
  { name: "Uniform", frequency: "year", optional: true },
  { name: "Exam fee", frequency: "term", optional: false },
];
const FREQS = [["term", "Per term"], ["month", "Monthly"], ["year", "Once a year"]];
const num = (v) => Number(v) || 0;

// spread a year total across terms; 50/30/20 for three terms, otherwise even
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
    addToFees: !!fee?.addToFees,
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
  const pill = (on) => `px-2.5 py-1 rounded-full border ${on ? "bg-orange-500 border-orange-500 text-white" : "border-slate-300 hover:bg-slate-50"}`;

  const submit = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return toast.error("Give the fee a name");
    if (!(basis > 0)) return toast.error("Enter the fee amount");
    if (f.useComp && f.comps.length && compSum !== basis) return toast.error(`Breakdown adds up to ${kes(compSum)} but the fee is ${kes(basis)}`);
    const body = {
      category: f.category, name: f.name, code: f.code, frequency: f.frequency, isDefault: f.isDefault,
      academicYear: f.isDefault ? "" : f.academicYear, optional: isExtra && f.optional,
      addToFees: isExtra && f.addToFees, classIds: f.classIds,
      termAmounts: f.frequency === "term" ? terms.map((t) => ({ termName: t, amount: num(f.amounts[t]) })) : [],
      amount: f.frequency === "term" ? 0 : num(f.amount),
      billTerm: f.frequency === "year" ? f.billTerm : "",
      components: f.useComp ? f.comps.map((c) => ({ name: c.name, amount: num(c.amount) })) : [],
      start: f.start, note: f.note, audience: f.audience,
    };
    setSaving(true);
    try {
      const r = edit ? await API.patch(`/fees/structures/${fee.id}`, body) : await API.post("/fees/structures", body);
      if (!edit) {
        toast.success(r.data.billed?.lines ? `Added and billed: ${kes(r.data.billed.amount)}` : "Added");
      } else {
        toast.success(r.data.changed ? "Updated" : "No changes to save");
        if (r.data.keptPaid) toast.warn(`${r.data.keptPaid} part-paid upcoming bills kept their old amount`);
      }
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
      subtitle={edit ? "Due and paid bills keep their amounts. Unpaid upcoming terms are updated." : isExtra ? "Tour, remedial and other charges" : "Enter each term. The whole year is billed at once."}>
      <form onSubmit={submit} className="space-y-4">
        {!edit && isExtra && (
          <div className="flex flex-wrap gap-1.5">
            {EXTRA_PRESETS.map((p) => (
              <button type="button" key={p.name} onClick={() => set({ name: p.name, frequency: p.frequency, optional: p.optional })}
                className={pill(f.name === p.name)}>{p.name}</button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-[1fr_90px] gap-3">
          <Field label="Name"><input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder={isExtra ? "e.g. Tour" : "e.g. School fees"} className={inp} /></Field>
          <Field label="Code"><input value={f.code} maxLength={8} onChange={(e) => set({ code: e.target.value })} className={`${inp} uppercase`} /></Field>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FREQS.map(([k, label]) => (
            <button type="button" key={k} onClick={() => set({ frequency: k })} className={pill(f.frequency === k)}>{label}</button>
          ))}
        </div>

        {f.frequency === "term" ? (
          <div className="rounded-lg border border-slate-200 p-3 space-y-3">
            {!terms.length ? (
              <p className="text-amber-700">No terms found. Add an academic year with terms in Settings.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {terms.map((t) => (
                  <Field key={t} label={t}><input type="number" min="0" value={f.amounts[t] || ""} onChange={(e) => set({ amounts: { ...f.amounts, [t]: e.target.value } })} className={inp} /></Field>
                ))}
              </div>
            )}
            <p className="text-sm">Year total <b>{kes(basis)}</b></p>
            <div className="flex flex-wrap items-center gap-2">
              <input type="number" min="0" value={f.annual} onChange={(e) => set({ annual: e.target.value })} placeholder="Split a year total" className={`${inp} !w-36`} />
              <button type="button" className={btn} disabled={!terms.length || !(num(f.annual) > 0)} onClick={() => set({ amounts: splitAnnual(num(f.annual), terms, false) })}>Evenly</button>
              <button type="button" className={btn} disabled={terms.length !== 3 || !(num(f.annual) > 0)} onClick={() => set({ amounts: splitAnnual(num(f.annual), terms, true) })}>50/30/20</button>
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label={f.frequency === "month" ? "Monthly amount (KES)" : "Amount (KES)"}><input type="number" min="0" value={f.amount} onChange={(e) => set({ amount: e.target.value })} className={inp} /></Field>
            {f.frequency === "year" && (
              <Field label="Due in term">
                <Select value={f.billTerm} onChange={(e) => set({ billTerm: e.target.value })} className={inp}>
                  <option value="">First term of the year</option>
                  {terms.map((t) => <option key={t}>{t}</option>)}
                </Select>
              </Field>
            )}
          </div>
        )}

        {isExtra && (
          <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-3">
            <input type="checkbox" checked={f.addToFees} onChange={(e) => set({ addToFees: e.target.checked })} className="mt-0.5" />
            <span>
              <b>Add to fees</b>
              <span className="block text-slate-500">{f.addToFees ? "Joins the student's fee balance." : "Kept separate with its own balance and receipt."}</span>
            </span>
          </label>
        )}

        <div>
          <span className={lbl}>Who pays?</span>
          <div className="flex flex-wrap gap-1.5 mt-1">
            <button type="button" onClick={() => set({ classIds: [] })} className={pill(!f.classIds.length)}>All classes</button>
            {classes.map((c) => (
              <button type="button" key={c._id} onClick={() => toggleClass(c._id)} className={pill(f.classIds.includes(c._id))}>{c.name}</button>
            ))}
          </div>
          {isExtra && (
            <label className="flex items-center gap-2 mt-2">
              <input type="checkbox" checked={f.optional} onChange={(e) => set({ optional: e.target.checked })} />
              Only students you opt in are charged
            </label>
          )}
        </div>
        <AudiencePicker value={f.audience} classes={classes} onChange={(audience) => set({ audience })} />

        {!edit && (
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Start from">
              <Select value={f.start} onChange={(e) => set({ start: e.target.value })} className={inp}>
                <option value="next">Next term</option>
                {current && <option value="current">This term: {current.term} {current.year}</option>}
                {past.map((p) => <option key={p.key} value={p.key}>{p.term} {p.year} (as arrears)</option>)}
              </Select>
            </Field>
            <Field label="Repeats">
              <Select value={f.isDefault ? "" : f.academicYear} className={inp}
                onChange={(e) => set(e.target.value ? { isDefault: false, academicYear: e.target.value } : { isDefault: true, academicYear: currentYear })}>
                <option value="">Every year</option>
                {years.map((y) => <option key={y} value={y}>{y} only</option>)}
              </Select>
            </Field>
          </div>
        )}

        <div className="rounded-lg border border-slate-200 p-3 space-y-2">
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={f.useComp} onChange={(e) => set({ useComp: e.target.checked })} />
            Breakdown (optional)
          </label>
          {f.useComp && (
            <>
              <div className="flex flex-wrap gap-1.5">
                {COMPONENT_PRESETS.map((p) => (
                  <button type="button" key={p} onClick={() => addComp(p)} className="px-2 py-0.5 rounded-full border border-slate-300">+ {p}</button>
                ))}
                <button type="button" onClick={() => addComp("")} className="px-2 py-0.5 rounded-full border border-orange-400 text-orange-600">+ Custom</button>
              </div>
              {f.comps.map((c, i) => (
                <div key={i} className="grid grid-cols-[1fr_110px_20px] gap-2 items-center">
                  <input value={c.name} onChange={(e) => setComp(i, { name: e.target.value })} placeholder="Name" className={inp} />
                  <input type="number" min="0" value={c.amount} onChange={(e) => setComp(i, { amount: e.target.value })} placeholder="Amount" className={inp} />
                  <button type="button" aria-label="Remove line" onClick={() => set({ comps: f.comps.filter((_, x) => x !== i) })} className="text-slate-400 hover:text-red-600"><i className="fa-solid fa-trash" /></button>
                </div>
              ))}
              <p className={compSum === basis ? "text-emerald-600" : "text-red-600"}>Allocated {kes(compSum)} of {kes(basis)}</p>
            </>
          )}
        </div>

        {edit && <Field label="Note for the history (optional)"><input value={f.note} onChange={(e) => set({ note: e.target.value })} className={inp} /></Field>}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <button type="button" onClick={onClose} className={btn}>Cancel</button>
          <button type="submit" disabled={saving} className={btnO}>{saving ? "Saving…" : edit ? "Save changes" : isExtra ? "Add charge" : "Add school fee"}</button>
        </div>
      </form>
    </Modal>
  );
}
