// src/components/admin/student/StudentFees.jsx — Fees tab of the student profile
import { useEffect, useState } from "react";
import API from "../../../api/axios";

const kes = (n) => `KES ${Math.round(n || 0).toLocaleString()}`;
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
const TONE = {
  Paid: "bg-emerald-50 text-emerald-700",
  "Part-paid": "bg-amber-50 text-amber-700",
  Due: "bg-red-50 text-red-700",
  Upcoming: "bg-slate-100 text-slate-600",
};
const card = "rounded-2xl border border-slate-200 bg-white p-4 text-sm";
const heading = "text-base font-bold text-slate-900 mb-2";

export default function StudentFees({ studentId, payments }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setData(null);
    setError("");
    API.get(`/fees/student/${studentId}`)
      .then((res) => alive && setData(res.data))
      .catch((err) => alive && setError(err.response?.data?.message || "Couldn't load fees"));
    return () => { alive = false; };
  }, [studentId]);

  if (error) return <p className="text-red-600 text-sm">{error}</p>;
  if (!data) return <p className="text-slate-500 text-sm">Loading…</p>;

  const { summary, terms, extras, opening } = data;

  return (
    <>
      <div className={card}>
        <p className="text-slate-500">School fees due now</p>
        <p className={`text-3xl font-bold ${summary.dueNow > 0 ? "text-red-600" : "text-emerald-600"}`}>{kes(summary.dueNow)}</p>
        {summary.arrearsBF > 0 && <p className="text-red-600">Includes {kes(summary.arrearsBF)} from earlier years</p>}
        {summary.credit > 0 && <p className="text-emerald-700">Credit carried forward: {kes(summary.credit)}</p>}
        <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100">
          {[["Year's fees", summary.yearBilled], ["Paid", summary.yearPaid], ["Rest of year", summary.upcoming]].map(([label, v]) => (
            <div key={label}>
              <p className="text-xs text-slate-500">{label}</p>
              <p className="font-bold">{kes(v)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <h4 className={heading}>School fees {summary.academicYear}</h4>
        {!terms.length && <p className="text-slate-500">Not billed yet</p>}
        {terms.map((t) => (
          <div key={t.term} className="flex items-center gap-2 py-2 border-b border-slate-100 last:border-0">
            <b className="flex-1">{t.term}</b>
            <span className="text-slate-500">{kes(t.paid)} of {kes(t.billed)}</span>
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${TONE[t.status]}`}>{t.status}</span>
          </div>
        ))}
      </div>

      {extras.length > 0 && (
        <div className={card}>
          <h4 className={heading}>Extra charges</h4>
          {extras.map((x) => (
            <div key={`${x.feeId}${x.academicYear}${x.term}`} className="flex gap-2 py-2">
              <span className="flex-1">{x.name} <span className="text-slate-400">{x.term} {x.academicYear}</span></span>
              <span className={x.balance ? "text-amber-700 font-semibold" : "text-emerald-600"}>{x.balance ? `${kes(x.balance)} owed` : "Paid"}</span>
            </div>
          ))}
        </div>
      )}

      {opening.map((o) => (
        <div key={`${o.academicYear}${o.term}`} className={card}>
          <h4 className={heading}>Before the system</h4>
          <p>{o.billed != null && `Billed ${kes(o.billed)}, paid ${kes(o.paid)}, `}balance {kes(o.balance)}</p>
          <p className="text-slate-500">Imported {fmtDate(o.at)}{o.byName ? ` by ${o.byName}` : ""}</p>
        </div>
      ))}

      <div className={card}>
        <h4 className={heading}>Payments</h4>
        {!payments.length && <p className="text-slate-500">No payments yet</p>}
        {payments.map((p) => (
          <div key={p._id} className="flex justify-between gap-3 py-2 border-b border-slate-100 last:border-0">
            <span className="text-slate-600">{fmtDate(p.paymentDate)}, {p.receiptNumber}, {p.method}</span>
            <span className={`font-semibold ${p.status === "reversed" ? "line-through text-slate-400" : ""}`}>{kes(p.amount)}</span>
          </div>
        ))}
      </div>
    </>
  );
}
