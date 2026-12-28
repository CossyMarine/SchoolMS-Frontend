// components/sports/Fines.jsx
import { useState } from "react";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { inp, kes } from "../library/kit";
import { Badge, FormModal, day, useList } from "./kit";

const big = "min-h-[48px] rounded-xl px-4 text-sm font-bold";
const soft = `${big} border border-slate-300 bg-white`;

export default function Fines() {
  const { user } = useAuth();
  const [charges, load] = useList("/sports/charges", "charges");
  const [view, setView] = useState("Owing");
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(null);
  const admin = user.role === "admin";
  const finance = admin || (user.role === "moderator" && user.permissions?.fees);
  const sports = admin || user.extraRoles?.includes("sports");

  if (!charges) return <p className="text-sm text-slate-500">Loading…</p>;

  const settle = (c, kind, title, fields) => setModal({
    title: `${title}: ${c.borrowerName}`, fields,
    onSubmit: (v) => API.post(`/sports/charges/${c._id}/settle`, { ...v, kind }),
  });
  const reverse = (c, e) => setModal({
    title: "Reverse entry",
    fields: [{ name: "reason", label: "Reason", required: true }],
    onSubmit: (v) => API.post(`/sports/charges/${c._id}/entries/${e._id}/reverse`, v),
  });

  const views = {
    Owing: charges.filter((c) => c.balance > 0),
    Cleared: charges.filter((c) => !(c.balance > 0)),
  };
  const shown = views[view].filter((c) =>
    `${c.borrowerName} ${c.itemName}`.toLowerCase().includes(q.toLowerCase()));
  const total = views.Owing.reduce((t, c) => t + c.balance, 0);

  return (
    <div className="space-y-3 max-w-3xl">
      <div className="rounded-2xl bg-[#D9430F] p-4 text-white">
        <p className="text-sm font-bold">Unpaid fines</p>
        <p className="text-4xl font-extrabold">{kes(total)}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {Object.keys(views).map((v) => (
          <button key={v} onClick={() => setView(v)} aria-pressed={view === v}
            className={`${big} ${view === v ? "bg-brand-dark text-white" : "bg-white border border-slate-300"}`}>
            {v} ({views[v].length})
          </button>
        ))}
      </div>
      <input className={`${inp} !min-h-[48px] !rounded-xl`} placeholder="Search person or item"
        value={q} onChange={(e) => setQ(e.target.value)} />
      {!shown.length && <p className="text-sm text-slate-500">Nothing here.</p>}

      {shown.map((c) => {
        const owed = c.replaceQty ? Math.ceil(c.balance / (c.amount / c.replaceQty) - 0.01) : 0;
        return (
          <div key={c._id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold">{c.borrowerName}</h3>
                <p className="text-sm text-slate-500 capitalize">{c.reason} {c.units} × {c.itemName} · {day(c.createdAt)}</p>
              </div>
              <span className="shrink-0"><Badge tone={c.balance ? "red" : "green"}>{c.status}</Badge></span>
            </div>
            <div>
              <p className={`text-3xl font-extrabold ${c.balance ? "text-red-700" : "text-emerald-700"}`}>{kes(c.balance)}</p>
              <p className="text-sm text-slate-500">of {kes(c.amount)}{owed > 0 && `, or ${owed} replacement(s)`}</p>
            </div>
            {c.balance > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {finance && <button className={`${big} col-span-2 bg-brand-orange text-white`} onClick={() => settle(c, "cash", "Payment", [
                  { name: "amount", label: "Amount (KES)", type: "number", step: "0.01", value: c.balance, required: true },
                  { name: "method", label: "Method", options: [["mpesa", "M-Pesa"], ["cash", "Cash"], ["bank", "Bank"]] },
                  { name: "reference", label: "Reference" },
                ])}>Record payment</button>}
                {sports && owed > 0 && <button className={soft} onClick={() => settle(c, "replacement", "Replacement", [
                  { name: "qty", label: `Units received (up to ${owed})`, type: "number", value: owed, required: true },
                ])}>Receive replacement</button>}
                {admin && <button className={soft} onClick={() => settle(c, "waiver", "Waive", [
                  { name: "reason", label: "Reason", required: true },
                ])}>Waive</button>}
              </div>
            )}
            {c.entries.length > 0 && (
              <details>
                <summary className="cursor-pointer py-2 text-sm font-bold underline">History ({c.entries.length})</summary>
                <div className="space-y-2">
                  {c.entries.map((e) => (
                    <div key={e._id} className={`flex justify-between gap-2 text-sm ${e.reversedAt ? "line-through text-slate-400" : "text-slate-600"}`}>
                      <span>
                        {day(e.at)} · {e.kind} {e.qty ? `× ${e.qty}` : ""} · {kes(e.value)} · {e.byName}
                        {e.reference && ` · ${e.reference}`}{e.reason && ` · ${e.reason}`}
                        {e.reverseReason && ` · reversed: ${e.reverseReason}`}
                      </span>
                      {admin && !e.reversedAt &&
                        <button onClick={() => reverse(c, e)} className="shrink-0 min-h-[44px] font-bold text-red-600">Reverse</button>}
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        );
      })}
      {modal && <FormModal {...modal} onClose={() => setModal(null)} onDone={load} />}
    </div>
  );
}
