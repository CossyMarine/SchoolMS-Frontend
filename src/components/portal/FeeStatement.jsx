import { useEffect, useState } from "react";
import API from "../../api/axios";
import { Kpi } from "../teacher/Cards";

const money = (n) => `KES ${(n || 0).toLocaleString()}`;

export default function FeeStatement({ studentId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    API.get(`/fees/student/${studentId}`)
      .then((res) => setData(res.data))
      .catch(() => setError(true));
  }, [studentId]);

  if (error) return <p className="text-sm text-red-600">Couldn't load the fee statement.</p>;
  if (!data) return <p className="text-sm text-slate-400">Loading…</p>;

  const sum = (key) => data.invoices.reduce((t, i) => t + i[key], 0);
  const billed = sum("totalExpected");
  const paid = sum("totalPaid");
  const balance = data.invoices.reduce((t, i) => t + Math.max(0, i.balance), 0);
  const progress = billed ? Math.min(100, Math.round((paid / billed) * 100)) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Total billed" value={money(billed)} />
        <Kpi label="Paid to date" value={money(paid)} />
        <Kpi label="Balance" value={balance > 0 ? money(balance) : "Cleared"} alert={balance > 0} />
      </div>

      <div>
        <p className="text-xs text-slate-500 mb-1">{progress}% paid</p>
        <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
          <div className="h-full bg-orange-500" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {data.invoices.map((inv) => (
        <div key={inv._id} className="bg-white border border-slate-200 rounded-xl p-4 text-xs">
          <div className="flex justify-between font-bold mb-2">
            <span>{inv.academicYear} · {inv.term}</span>
            <span className={inv.balance > 0 ? "text-red-600" : "text-emerald-600"}>
              {inv.balance > 0 ? money(inv.balance) : "Cleared"}
            </span>
          </div>
          {inv.lineItems.map((li) => (
            <div key={li._id} className="flex justify-between gap-3 text-slate-500 py-0.5">
              <span>{li.name}</span>
              <span>{money(li.amountExpected)} (paid {money(li.amountPaid)})</span>
            </div>
          ))}
        </div>
      ))}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <h3 className="font-bold text-sm px-4 py-3">Payments recorded</h3>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>{["Date", "Receipt", "Method", "Reference", "Amount"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.payments.map((p) => (
              <tr key={p._id}>
                <td className="px-4 py-2">{new Date(p.paymentDate).toLocaleDateString("en-GB")}</td>
                <td className="px-4 py-2 font-mono">{p.receiptNumber}</td>
                <td className="px-4 py-2 capitalize">{p.method}</td>
                <td className="px-4 py-2">{p.reference || "—"}</td>
                <td className="px-4 py-2 font-bold">{money(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.payments.length && <p className="px-4 py-3 text-xs text-slate-400">No payments yet.</p>}
      </div>
    </div>
  );
}
