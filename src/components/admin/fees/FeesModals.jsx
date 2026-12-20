// src/components/admin/fees/FeesModals.jsx
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { printHTML, receiptHTML, statementHTML, remittanceHTML, fmtDate } from "../../../utils/printDoc";
import { btn, btnO, inp, kes, errMsg, todayISO, dateOnly, withBalances, METHOD_LABEL, Field, Modal } from "./shared";

const PARENT_METHODS = ["mpesa", "cash", "bank", "cheque", "other"];

/* ------------------------------ record payment ------------------------------ */

export function PayModal({ students, student, school, onClose, onSaved }) {
  const [pid, setPid] = useState(student ? `${student.admissionNumber} · ${student.name}` : "");
  const row = useMemo(() => {
    const adm = (pid.split(" ")[0] || "").trim().toLowerCase();
    return students.find((s) => s.admissionNumber.toLowerCase() === adm) || null;
  }, [pid, students]);

  const [amount, setAmount] = useState(student?.parentDue ? String(student.parentDue) : "");
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState("mpesa");
  const [reference, setReference] = useState("");
  const [print, setPrint] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!student && row) setAmount(row.parentDue ? String(row.parentDue) : "");
  }, [row?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    if (!row) return toast.error("Student not found");
    const v = Math.round(Number(amount));
    if (!(v > 0)) return toast.error("Enter an amount");
    if (row.billed === 0) return toast.error("This student has no invoice yet — generate invoices first");
    if (v > row.parentDue) return toast.error(`Amount exceeds what the parent owes (${kes(row.parentDue)})`);

    setBusy(true);
    try {
      const res = await API.post("/fees/payments", {
        studentId: row.id, amount: v, method, reference: reference.trim() || undefined, paymentDate: date,
      });
      const p = res.data.payment;
      toast.success(`Receipt ${p.receiptNumber} issued`);
      if (print) {
        printHTML(
          receiptHTML({
            school,
            p: {
              receiptNumber: p.receiptNumber, date: p.paymentDate || p.createdAt, method: p.method, reference: p.reference,
              amount: p.amount, status: p.status, sponsor: null, recordedBy: "",
              student: { admissionNumber: row.admissionNumber, name: row.name, className: `${row.className}${row.stream ? ` ${row.stream}` : ""}` },
            },
            balanceLabel: "Balance after payment",
            balance: Math.max(0, row.balance - v),
          })
        );
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Payment failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Record payment" onClose={onClose}>
      <Field label="Student">
        <input list="fees-plist" value={pid} onChange={(e) => setPid(e.target.value)} placeholder="Adm no or name" className={inp} />
      </Field>
      <datalist id="fees-plist">
        {students.map((s) => <option key={s.id} value={`${s.admissionNumber} · ${s.name}`} />)}
      </datalist>
      {row && (
        <p className="text-slate-500">
          <b>{row.name}</b> · {row.className} · parent owes <b className="text-red-600">{kes(row.parentDue)}</b>
          {row.sponsor && <span className="text-blue-600"> (sponsor covers {kes(row.pledge)})</span>}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (KES)"><input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className={inp} /></Field>
        <Field label="Date"><input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} className={inp} /></Field>
        <Field label="Method">
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inp}>
            {PARENT_METHODS.map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
          </select>
        </Field>
        <Field label="Reference"><input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="M-Pesa code, slip no..." className={inp} /></Field>
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" className="accent-orange-500" checked={print} onChange={(e) => setPrint(e.target.checked)} /> Print receipt after saving</label>
      <button onClick={submit} disabled={busy} className={`${btnO} w-full`}>{busy ? "Saving…" : "Save payment"}</button>
    </Modal>
  );
}

/* ------------------------------ statement ------------------------------ */

export function StatementModal({ student: s, school, isAdmin, refreshKey, onClose, onPay, onReverse }) {
  const Y = new Date().getFullYear();
  const [from, setFrom] = useState(`${Y}-01-01`);
  const [to, setTo] = useState(`${Y}-12-31`);
  const [all, setAll] = useState(null);

  useEffect(() => {
    API.get("/fees/payments", { params: { studentId: s.id, limit: 500 } })
      .then((res) => setAll(res.data.payments))
      .catch((err) => toast.error(errMsg(err, "Failed to load statement")));
  }, [s.id, refreshKey]);

  const rows = useMemo(
    () => withBalances(s.billed, all || []).filter((p) => dateOnly(p.date) >= from && dateOnly(p.date) <= to),
    [all, s.billed, from, to]
  );
  const inPeriod = rows.filter((p) => p.status !== "reversed").reduce((a, p) => a + p.amount, 0);

  const printOne = (p) =>
    printHTML(
      receiptHTML({
        school,
        p: { ...p, student: { admissionNumber: s.admissionNumber, name: s.name, className: s.className } },
        balanceLabel: "Balance after payment",
        balance: p.balanceAfter ?? s.balance,
      })
    );

  return (
    <Modal title={s.name} subtitle={`${s.admissionNumber} · ${s.className}${s.stream ? ` ${s.stream}` : ""}`} onClose={onClose} wide>
      <div className="flex flex-wrap gap-2 items-end">
        <Field label="From"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inp} /></Field>
        <Field label="To"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inp} /></Field>
        <button onClick={() => printHTML(statementHTML({ school, s, from, to, rows }))} className={btn}>Print statement</button>
        <button onClick={() => onPay(s)} className={btnO}>Record payment</button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-center">
        {[["Fees billed", s.billed], ["Sponsor pledge", s.pledge], ["Total paid", s.paid], ["Balance", s.balance], ["Paid in period", inPeriod]].map(([l, v]) => (
          <div key={l} className="bg-slate-50 rounded-lg p-2"><p className="text-[10px] text-slate-500 uppercase">{l}</p><b>{kes(v)}</b></div>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr><th className="p-2">Date</th><th className="p-2">Receipt</th><th className="p-2">Method</th><th className="p-2">Ref</th><th className="p-2">Amount</th><th className="p-2">Balance</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {all === null ? (
              <tr><td colSpan={7} className="p-4 text-center text-slate-400">Loading…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="p-4 text-center text-slate-400">No transactions in this period</td></tr>
            ) : (
              rows.map((p) => (
                <tr key={p.id} className={p.status === "reversed" ? "line-through text-slate-400" : ""} title={p.reversalReason || undefined}>
                  <td className="p-2">{fmtDate(p.date)}</td>
                  <td className="p-2 font-mono">{p.receiptNumber}</td>
                  <td className="p-2">{METHOD_LABEL[p.method] || p.method}</td>
                  <td className="p-2">{p.reference}</td>
                  <td className="p-2 font-semibold">{kes(p.amount)}</td>
                  <td className="p-2">{p.balanceAfter === null ? "—" : kes(p.balanceAfter)}</td>
                  <td className="p-2 text-right whitespace-nowrap">
                    <button onClick={() => printOne(p)} className="text-orange-600 font-semibold">Receipt</button>
                    {isAdmin && p.status !== "reversed" && <button onClick={() => onReverse(p)} className="text-red-500 ml-2">Reverse</button>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

/* ------------------------------ reverse a payment ------------------------------ */

export function ReverseModal({ payment, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!reason.trim()) return toast.error("A reason is required");
    setBusy(true);
    try {
      await API.post(`/fees/payments/${payment.id}/reverse`, { reason: reason.trim() });
      toast.success("Payment reversed");
      onDone();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Failed to reverse payment"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Reverse payment" subtitle={`${payment.receiptNumber} · ${kes(payment.amount)}`} onClose={onClose} z="z-[60]">
      <p className="text-slate-500">The balance owed goes back up and the receipt stays on record as reversed. This can't be undone.</p>
      <Field label="Reason">
        <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Wrong student, duplicate entry" className={inp} />
      </Field>
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className={btn}>Cancel</button>
        <button onClick={submit} disabled={busy} className="text-xs font-bold px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-60">
          {busy ? "Reversing…" : "Reverse payment"}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------ sponsorship ------------------------------ */

export function SponsorFormModal({ onClose, onSaved }) {
  const [f, setF] = useState({ name: "", contact: "", phone: "", email: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = async () => {
    if (!f.name.trim()) return toast.error("Enter a sponsor name");
    setBusy(true);
    try {
      await API.post("/fees/sponsors", f);
      toast.success("Sponsor added");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Failed to add sponsor"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Add sponsor" onClose={onClose}>
      <Field label="Sponsor name"><input value={f.name} onChange={set("name")} className={inp} /></Field>
      <Field label="Contact person"><input value={f.contact} onChange={set("contact")} className={inp} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Phone"><input value={f.phone} onChange={set("phone")} className={inp} /></Field>
        <Field label="Email"><input type="email" value={f.email} onChange={set("email")} className={inp} /></Field>
      </div>
      <button onClick={submit} disabled={busy} className={`${btnO} w-full`}>{busy ? "Saving…" : "Save sponsor"}</button>
    </Modal>
  );
}

export function AssignSponsorModal({ student: s, sponsors, onClose, onSaved }) {
  const [sponsorId, setSponsorId] = useState(s.sponsor?.id || sponsors[0]?.id || "");
  const [mode, setMode] = useState("pct");
  const [value, setValue] = useState(s.pledge && s.billed ? String(Math.round((s.pledge / s.billed) * 100)) : "100");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const v = Number(value);
    const amount = mode === "pct" ? Math.round((s.billed * Math.min(100, v)) / 100) : Math.round(v);
    if (!sponsorId) return toast.error("Add a sponsor first");
    if (!(amount > 0)) return toast.error("Enter a value");
    setBusy(true);
    try {
      await API.put(`/fees/sponsorship/${s.id}`, { sponsorId, amount });
      toast.success("Sponsorship saved");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Failed to save sponsorship"));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm("Remove this sponsorship?")) return;
    setBusy(true);
    try {
      await API.delete(`/fees/sponsorship/${s.id}`);
      toast.success("Sponsorship removed");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Failed to remove sponsorship"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Sponsorship: ${s.name}`} subtitle={s.billed ? `Fees billed ${kes(s.billed)}` : "No invoice yet — generate invoices first"} onClose={onClose}>
      {sponsors.length === 0 ? (
        <p className="text-slate-500">No sponsors yet. Add one from the Sponsorship tab first.</p>
      ) : (
        <>
          <Field label="Sponsor">
            <select value={sponsorId} onChange={(e) => setSponsorId(e.target.value)} className={inp}>
              {sponsors.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Covers">
              <select value={mode} onChange={(e) => setMode(e.target.value)} className={inp}>
                <option value="pct">Percent of fee</option>
                <option value="amt">Fixed amount (KES)</option>
              </select>
            </Field>
            <Field label="Value"><input type="number" min="1" value={value} onChange={(e) => setValue(e.target.value)} className={inp} /></Field>
          </div>
          <button onClick={save} disabled={busy || !s.billed} className={`${btnO} w-full`}>Save sponsorship</button>
        </>
      )}
      {s.sponsor && <button onClick={remove} disabled={busy} className={`${btn} w-full text-red-600`}>Remove sponsorship</button>}
    </Modal>
  );
}

export function SponsorStudentsModal({ sponsor: z, school, onClose, onPay, onInvoice }) {
  return (
    <Modal title={z.name} subtitle={`${z.students.length} sponsored students`} onClose={onClose} wide>
      <div className="flex gap-2">
        <button onClick={() => onPay(z)} className={btnO}>Record payment</button>
        <button onClick={() => onInvoice(z, school)} className={btn}>Print invoice</button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr><th className="p-2">Adm</th><th className="p-2">Student</th><th className="p-2">Class</th><th className="p-2">Pledged</th><th className="p-2">Received</th><th className="p-2">Owing</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {z.students.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-slate-400">No sponsored students yet</td></tr>}
            {z.students.map((s) => (
              <tr key={s.id}>
                <td className="p-2 font-mono">{s.admissionNumber}</td><td className="p-2">{s.name}</td><td className="p-2">{s.className}</td>
                <td className="p-2">{kes(s.pledge)}</td><td className="p-2">{kes(s.received)}</td>
                <td className="p-2 font-semibold text-red-600">{s.outstanding ? kes(s.outstanding) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

export function SponsorPayModal({ sponsor: z, school, onClose, onSaved }) {
  const [amount, setAmount] = useState(String(z.outstanding || ""));
  const [date, setDate] = useState(todayISO());
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const v = Math.round(Number(amount));
    if (!(v > 0)) return toast.error("Enter an amount");
    if (v > z.outstanding) return toast.error(`Amount exceeds outstanding ${kes(z.outstanding)}`);
    setBusy(true);
    try {
      const res = await API.post(`/fees/sponsors/${z.id}/payments`, { amount: v, reference: reference.trim() || undefined, paymentDate: date });
      toast.success("Sponsor payment allocated");
      printHTML(remittanceHTML({ school, sponsor: z, date, reference: reference.trim(), amount: v, payments: res.data.payments }));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Sponsor payment failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Sponsor payment: ${z.name}`} subtitle={`Outstanding ${kes(z.outstanding)}. Allocated to students in admission order.`} onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (KES)"><input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className={inp} /></Field>
        <Field label="Date"><input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} className={inp} /></Field>
      </div>
      <Field label="Reference"><input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Bank slip / EFT ref" className={inp} /></Field>
      <button onClick={submit} disabled={busy} className={`${btnO} w-full`}>{busy ? "Saving…" : "Save & print remittance"}</button>
    </Modal>
  );
}

/* ------------------------------ reminders ------------------------------ */

const DEFAULT_TPL =
  "Dear Parent, {name} ({id}, {class}) has a fee balance of {balance} at {school}. Kindly clear it at your earliest convenience. Thank you.";

export function RemindModal({ targets, school, onClose, onSent }) {
  const [tpl, setTpl] = useState(DEFAULT_TPL);
  const [busy, setBusy] = useState(false);

  const preview = targets[0]
    ? tpl
        .replace(/\{name\}/g, targets[0].name).replace(/\{id\}/g, targets[0].admissionNumber).replace(/\{class\}/g, targets[0].className)
        .replace(/\{balance\}/g, kes(targets[0].parentDue)).replace(/\{paid\}/g, kes(targets[0].paid)).replace(/\{school\}/g, school?.name || "")
    : "";

  const send = async () => {
    setBusy(true);
    try {
      const res = await API.post("/fees/reminders", { template: tpl, studentIds: targets.map((t) => t.id) }, { timeout: 60000 });
      const { sent, failed, noPhone } = res.data;
      toast.success(`${sent} sent${failed ? ` · ${failed} failed` : ""}${noPhone ? ` · ${noPhone} have no phone number` : ""}`);
      onSent?.();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Failed to send reminders"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Send reminders to ${targets.length} parent${targets.length === 1 ? "" : "s"}`} onClose={onClose}>
      <Field label="Message template"><textarea rows={4} maxLength={480} value={tpl} onChange={(e) => setTpl(e.target.value)} className={inp} /></Field>
      <p className="text-slate-400">Placeholders: {"{name} {id} {class} {balance} {paid} {school}"}. {"{balance}"} is what the parent owes after any sponsor cover. Sent by SMS to the primary guardian.</p>
      <div className="bg-slate-50 rounded-lg p-3">
        <p className="text-[10px] uppercase text-slate-500 mb-1">Preview</p>
        <p>{preview}</p>
      </div>
      <button onClick={send} disabled={busy} className={`${btnO} w-full`}>{busy ? "Sending…" : `Send to ${targets.length} parent${targets.length === 1 ? "" : "s"}`}</button>
    </Modal>
  );
}

/* ------------------------------ import result ------------------------------ */

export function ImportResultModal({ result, onClose }) {
  return (
    <Modal title="Import complete" onClose={onClose}>
      <p>
        <b className="text-emerald-600">{result.imported}</b> payments imported ({kes(result.total)}) ·{" "}
        <b className="text-red-600">{result.errors.length}</b> skipped
      </p>
      {result.errors.length > 0 && (
        <div className="bg-red-50 text-red-700 rounded-lg p-3 max-h-48 overflow-y-auto space-y-1">
          {result.errors.slice(0, 50).map((e, i) => <div key={i}>{e}</div>)}
          {result.errors.length > 50 && <div>…and {result.errors.length - 50} more</div>}
        </div>
      )}
      <button onClick={onClose} className={`${btn} w-full`}>Close</button>
    </Modal>
  );
}

/* ------------------------------ generate invoices ------------------------------ */

export function InvoicesModal({ classes, school, onClose, onGenerated }) {
  const years = school?.academicYears || [];
  const feeTypes = school?.feeTypes || [];
  const currentYear = years.find((y) => y.isCurrent)?.year || years[0]?.year || "";

  const [classId, setClassId] = useState("");
  const [academicYear, setAcademicYear] = useState(currentYear);
  const [term, setTerm] = useState("");
  const [selected, setSelected] = useState({}); // feeTypeId -> amount
  const [busy, setBusy] = useState(false);

  const terms = years.find((y) => y.year === academicYear)?.terms || [];
  const toggle = (id) =>
    setSelected((prev) => {
      const next = { ...prev };
      if (id in next) delete next[id];
      else next[id] = "";
      return next;
    });

  const submit = async () => {
    const ids = Object.keys(selected);
    if (!classId || !academicYear || !term || !ids.length) return toast.error("Choose a class, year, term and at least one fee type");
    if (ids.some((id) => !(Number(selected[id]) > 0))) return toast.error("Enter an amount greater than 0 for each selected fee type");
    setBusy(true);
    try {
      const res = await API.post(
        "/fees/generate-invoices",
        { classId, academicYear, term, feeTypeIds: ids, amounts: Object.fromEntries(ids.map((id) => [id, Number(selected[id])])) },
        { timeout: 60000 }
      );
      toast.success(res.data.message || "Invoices generated");
      onGenerated();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Failed to generate invoices"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Generate term invoices" subtitle="Creates an invoice for every active student in the class. Running it again only adds fee types a student doesn't have yet; amounts already invoiced don't change." onClose={onClose} wide>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Field label="Class">
          <select value={classId} onChange={(e) => setClassId(e.target.value)} className={inp}>
            <option value="">Select class…</option>
            {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Academic year">
          {years.length ? (
            <select value={academicYear} onChange={(e) => { setAcademicYear(e.target.value); setTerm(""); }} className={inp}>
              {years.map((y) => <option key={y._id} value={y.year}>{y.year}</option>)}
            </select>
          ) : (
            <input value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} placeholder="e.g. 2026" className={inp} />
          )}
        </Field>
        <Field label="Term">
          {terms.length ? (
            <select value={term} onChange={(e) => setTerm(e.target.value)} className={inp}>
              <option value="">Select term…</option>
              {terms.map((t) => <option key={t._id} value={t.name}>{t.name}</option>)}
            </select>
          ) : (
            <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="e.g. Term 2" className={inp} />
          )}
        </Field>
      </div>

      <div>
        <p className="text-[11px] font-bold uppercase text-slate-600 mb-2">Fee types</p>
        {feeTypes.length === 0 ? (
          <p className="text-slate-400">No fee types configured yet — add them in school settings first.</p>
        ) : (
          <div className="space-y-2">
            {feeTypes.map((ft) => {
              const on = ft._id in selected;
              return (
                <div key={ft._id} className={`flex items-center gap-3 px-3 py-2 rounded-lg border ${on ? "border-orange-300 bg-orange-50/50" : "border-slate-200"}`}>
                  <input type="checkbox" className="accent-orange-500" checked={on} onChange={() => toggle(ft._id)} />
                  <span className="font-medium flex-1">{ft.name}</span>
                  {on && (
                    <input type="number" min="1" placeholder="Amount (KES)" value={selected[ft._id]}
                      onChange={(e) => setSelected((p) => ({ ...p, [ft._id]: e.target.value }))} className="w-36 px-3 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-orange-500" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div className="flex justify-end pt-3 border-t border-slate-200">
        <button onClick={submit} disabled={busy} className={btnO}>{busy ? "Generating…" : "Generate invoices"}</button>
      </div>
    </Modal>
  );
}
