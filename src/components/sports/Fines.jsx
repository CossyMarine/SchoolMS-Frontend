import { useState } from "react";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { btn, kes } from "../library/kit";
import { Badge, Empty, FormModal, card, day, useList } from "./kit";

export default function Fines() {
  const { user } = useAuth();
  const [charges, load] = useList("/sports/charges", "charges");
  const [modal, setModal] = useState(null);
  const admin = user.role === "admin";
  const finance = admin || (user.role === "moderator" && user.permissions?.fees);
  const sports = admin || user.extraRoles?.includes("sports");

  const settle = (c, kind, title, fields) => setModal({
    title: `${title}: ${c.borrowerName}`, fields,
    onSubmit: (v) => API.post(`/sports/charges/${c._id}/settle`, { ...v, kind }),
  });
  const reverse = (c, e) => setModal({
    title: "Reverse entry",
    fields: [{ name: "reason", label: "Reason", required: true }],
    onSubmit: (v) => API.post(`/sports/charges/${c._id}/entries/${e._id}/reverse`, v),
  });

  return (
    <div className="space-y-3">
      <Empty list={charges} text="No fines recorded." />
      {charges?.map((c) => {
        const owed = c.replaceQty ? Math.ceil(c.balance / (c.amount / c.replaceQty) - 0.01) : 0;
        return (
          <div key={c._id} className={`${card} space-y-2`}>
            <div className="flex justify-between gap-2">
              <b>{c.borrowerName}</b>
              <Badge tone={c.balance ? "red" : "green"}>{c.status}</Badge>
            </div>
            <p className="capitalize">{c.reason} {c.units} × {c.itemName} · {day(c.createdAt)}</p>
            <p>Fine {kes(c.amount)} · <b>Balance {kes(c.balance)}</b>{owed > 0 && ` or ${owed} replacement(s)`}</p>
            {c.entries.map((e) => (
              <p key={e._id} className={`flex justify-between gap-2 ${e.reversedAt ? "line-through text-slate-400" : "text-slate-500"}`}>
                <span>
                  {day(e.at)} · {e.kind} {e.qty ? `× ${e.qty}` : ""} · {kes(e.value)} · {e.byName}
                  {e.reference && ` · ${e.reference}`}{e.reason && ` · ${e.reason}`}
                  {e.reverseReason && ` · reversed: ${e.reverseReason}`}
                </span>
                {admin && !e.reversedAt &&
                  <button onClick={() => reverse(c, e)} className="text-red-600 font-semibold">Reverse</button>}
              </p>
            ))}
            {c.balance > 0 && (
              <div className="flex flex-wrap gap-2">
                {finance && <button className={btn} onClick={() => settle(c, "cash", "Payment", [
                  { name: "amount", label: "Amount (KES)", type: "number", step: "0.01", value: c.balance, required: true },
                  { name: "method", label: "Method", options: [["mpesa", "M-Pesa"], ["cash", "Cash"], ["bank", "Bank"]] },
                  { name: "reference", label: "Reference" },
                ])}>Record payment</button>}
                {sports && owed > 0 && <button className={btn} onClick={() => settle(c, "replacement", "Replacement", [
                  { name: "qty", label: `Units received (up to ${owed})`, type: "number", value: owed, required: true },
                ])}>Receive replacement</button>}
                {admin && <button className={btn} onClick={() => settle(c, "waiver", "Waive", [
                  { name: "reason", label: "Reason", required: true },
                ])}>Waive</button>}
              </div>
            )}
          </div>
        );
      })}
      {modal && <FormModal {...modal} onClose={() => setModal(null)} onDone={load} />}
    </div>
  );
}
