// src/components/admin/fees/BursaryModal.jsx
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Modal, Field, btn, btnO, inp, kes, errMsg, todayISO } from "./shared";

export default function BursaryModal({ students, onClose, onSaved }) {
  const [f, setF] = useState({ source: "", reference: "", total: "", paymentDate: todayISO() });
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setAsking(false); };

  const term = q.trim().toLowerCase();
  const matches = term
    ? students.filter((s) => s.balance > 0 && !rows.some((r) => r.id === s.id) && `${s.admissionNumber} ${s.name}`.toLowerCase().includes(term)).slice(0, 6)
    : [];
  const sum = rows.reduce((t, r) => t + (Number(r.amount) || 0), 0);
  const left = (Number(f.total) || 0) - sum;
  const ready = rows.length > 0 && left === 0 && rows.every((r) => Number(r.amount) > 0 && Number(r.amount) <= r.balance);

  const change = (next) => { setRows(next); setAsking(false); };

  const save = async () => {
    setBusy(true);
    try {
      await API.post("/fees/bursaries", { ...f, rows: rows.map((r) => ({ studentId: r.id, amount: Number(r.amount) })) });
      toast.success("Bursary recorded");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Bursary was not saved"));
      setAsking(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Record bursary" subtitle="One cheque, one or more students" onClose={onClose}>
      <Field label="Bursary from (optional)"><input value={f.source} onChange={set("source")} placeholder="e.g. CDF, County" className={inp} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Cheque / reference"><input value={f.reference} onChange={set("reference")} className={inp} /></Field>
        <Field label="Date"><input type="date" value={f.paymentDate} onChange={set("paymentDate")} className={inp} /></Field>
      </div>
      <Field label="Total amount (KES)"><input type="number" min="1" value={f.total} onChange={set("total")} className={inp} /></Field>

      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add student: name or admission number" className={inp} />
      {matches.map((s) => (
        <button key={s.id} onClick={() => { change([...rows, { ...s, amount: String(Math.max(0, Math.min(s.balance, left))) }]); setQ(""); }} className={`${btn} w-full flex justify-between`}>
          <span>{s.admissionNumber} · {s.name}</span><span>owes {kes(s.balance)}</span>
        </button>
      ))}

      {rows.map((r) => (
        <div key={r.id} className="flex items-center gap-2">
          <div className="flex-1">
            <p className="font-semibold">{r.name}</p>
            <p className={Number(r.amount) > r.balance ? "text-red-600" : "text-slate-500"}>owes {kes(r.balance)}</p>
          </div>
          <input type="number" min="1" value={r.amount} onChange={(e) => change(rows.map((x) => (x.id === r.id ? { ...x, amount: e.target.value } : x)))} className={`${inp} !w-28`} />
          <button onClick={() => change(rows.filter((x) => x.id !== r.id))} aria-label="Remove" className="text-slate-400"><i className="fa-solid fa-xmark" /></button>
        </div>
      ))}

      <p className={`font-semibold ${left === 0 ? "text-emerald-700" : "text-red-600"}`}>{left >= 0 ? `Left to share: ${kes(left)}` : `Over the total by ${kes(-left)}`}</p>

      {asking ? (
        <div className="rounded-lg border border-orange-300 bg-orange-50 p-3 space-y-2">
          <p className="font-semibold">Record {kes(sum)} for {rows.length} student{rows.length === 1 ? "" : "s"}?</p>
          <div className="flex gap-2">
            <button onClick={save} disabled={busy} className={btnO}>{busy ? "Saving…" : "Confirm"}</button>
            <button onClick={() => setAsking(false)} disabled={busy} className={btn}>Cancel</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAsking(true)} disabled={!ready} className={`${btnO} w-full`}>Save bursary</button>
      )}
    </Modal>
  );
}
