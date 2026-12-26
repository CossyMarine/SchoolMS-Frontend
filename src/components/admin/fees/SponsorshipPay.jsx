import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { btn, btnO, inp, kes, errMsg, todayISO, Field } from "./shared";

const chip = (on) => `rounded-xl border px-3 py-2 font-semibold ${on ? "border-orange-500 bg-orange-50 text-orange-700" : "border-slate-200 bg-white"}`;

export default function SponsorshipPay({ students, sponsors, student, onClose, onSaved, onGrant }) {
  const [kind, setKind] = useState("external");
  const [sponsorId, setSponsorId] = useState(student?.sponsor?.id || "");
  const [amounts, setAmounts] = useState({});
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(todayISO());
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const sponsor = sponsors.find((z) => z.id === sponsorId);
  const owing = (sponsor?.students || []).filter((x) => x.outstanding > 0);
  const rows = owing
    .map((x) => ({ studentId: x.id, amount: Number(amounts[x.id]) || 0, max: x.outstanding }))
    .filter((x) => x.amount !== 0);
  const total = rows.reduce((t, x) => t + x.amount, 0);
  const bad = rows.some((x) => !Number.isInteger(x.amount) || x.amount < 0 || x.amount > x.max);

  const save = async () => {
    if (!window.confirm(`Record ${kes(total)} from ${sponsor.name}?`)) return;
    setBusy(true);
    try {
      const { data } = await API.post(`/fees/sponsors/${sponsorId}/payments`, {
        amount: total,
        rows: rows.map(({ studentId, amount }) => ({ studentId, amount })),
        reference: reference.trim() || undefined,
        paymentDate: date,
      });
      toast.success(`${data.payments.length} receipt(s) issued`);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "It was not saved"));
    } finally {
      setBusy(false);
    }
  };

  const term = q.trim().toLowerCase();

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setKind("external")} className={chip(kind === "external")}>Money from a sponsor</button>
        <button type="button" onClick={() => setKind("internal")} className={chip(kind === "internal")}>School cover (no money)</button>
      </div>

      {kind === "internal" ? (
        <>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or admission number" className={inp} />
          <div className="max-h-60 overflow-y-auto">
            {students.filter((x) => `${x.name} ${x.admissionNumber}`.toLowerCase().includes(term)).slice(0, 8).map((x) => (
              <button key={x.id} type="button" onClick={() => onGrant(x)} className="w-full flex justify-between gap-2 px-3 py-2 text-left hover:bg-orange-50">
                <span><b>{x.name}</b><span className="block text-slate-500">{x.admissionNumber}</span></span>
                <span>{kes(x.balance)}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <Field label="Sponsor">
            <select value={sponsorId} onChange={(e) => { setSponsorId(e.target.value); setAmounts({}); }} className={inp}>
              <option value="">Choose a sponsor</option>
              {sponsors.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            </select>
          </Field>
          {sponsor && !owing.length && <p className="text-slate-500">Nothing outstanding for {sponsor.name}.</p>}
          {owing.length > 0 && (
            <>
              <button type="button" className={btn} onClick={() => setAmounts(Object.fromEntries(owing.map((x) => [x.id, String(x.outstanding)])))}>Fill all outstanding</button>
              {owing.map((x) => (
                <div key={x.id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{x.name}</p>
                    <p className="text-slate-500">Pledged {kes(x.pledge)} · Paid {kes(x.received)} · Due {kes(x.outstanding)}</p>
                  </div>
                  <input type="number" min="0" max={x.outstanding} aria-label={`Amount for ${x.name}`} value={amounts[x.id] || ""}
                    onChange={(e) => setAmounts((a) => ({ ...a, [x.id]: e.target.value }))} className={`${inp} !w-28`} />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-2">
                <Field label="Reference"><input value={reference} maxLength={60} onChange={(e) => setReference(e.target.value)} className={inp} /></Field>
                <Field label="Date"><input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} className={inp} /></Field>
              </div>
              {bad && <p className="font-semibold text-red-600">Use whole amounts no higher than what is due</p>}
              <button type="button" onClick={save} disabled={busy || bad || !total || !date} className={`${btnO} w-full !py-3`}>
                {busy ? "Saving…" : `Record ${kes(total)}`}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
