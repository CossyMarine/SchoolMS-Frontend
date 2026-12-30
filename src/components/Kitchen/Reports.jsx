// components/Kitchen/Reports.jsx
import { useState } from "react";
import API from "../../api/axios";
import { inp, btn, kes } from "../library/kit";
import { card, FormModal } from "../sports/kit";
import { useData, today, addDays } from "./parts";
import { originOf } from "./origins";

const TYPES = { receive: "Received", issue: "Issued", waste: "Lost", count: "Counted", reversal: "Reversal" };
const fromOf = (m) => (m.type === "receive" ? originOf(m.origin).label : "");

const downloadCsv = (moves, from, to) => {
  const cell = (x) => `"${String(x ?? "").replace(/^([=+@]|-(?!\d))/, "'$1").replace(/"/g, '""')}"`;
  const head = ["Date", "Type", "Food", "Quantity", "Unit", "Cost", "From", "Supplier or donor", "Meal", "Eaters", "Staff", "By", "Note", "Reversed"];
  const rows = moves.map((m) => [m.date, TYPES[m.type], m.item?.name, m.qty, m.item?.unit, m.cost,
    fromOf(m), m.supplier, m.service?.meal, m.service?.eaters, m.service?.staff, m.byName, m.note, m.reversedAt ? "Yes" : ""]);
  const url = URL.createObjectURL(new Blob([[head, ...rows].map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `kitchen-${from}-to-${to}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

export default function Reports() {
  const [from, setFrom] = useState(addDays(today(), -6));
  const [to, setTo] = useState(today());
  const [report, reloadReport] = useData(`/kitchen/report?from=${from}&to=${to}`);
  const [data, reloadMoves] = useData(`/kitchen/moves?from=${from}&to=${to}`);
  const [reversing, setReversing] = useState(null);
  if (!report || !data) return <p className="text-sm text-slate-400">Loading…</p>;

  const stats = [["Meals served", report.served], ["Students and visitors", report.served - report.staffServed],
    ["Staff meals", report.staffServed], ["Cost per meal", kes(report.costPerMeal)],
    ["Food used", kes(report.foodCost)], ["Spent on deliveries", kes(report.spent)]];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <input className={`${inp} !w-40`} type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        <input className={`${inp} !w-40`} type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />
        <button className={btn} onClick={() => downloadCsv(data.moves, from, to)}>Export CSV</button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {stats.map(([label, value]) => (
          <div key={label} className={card}><p className="text-slate-500">{label}</p><b className="text-xl">{value}</b></div>
        ))}
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-left">
          <thead><tr>{["Food", "Received", "Used", "Lost"].map((h) => <th key={h} className="py-1">{h}</th>)}</tr></thead>
          <tbody>
            {report.foods.map((f) => (
              <tr key={f.name} className="border-t border-slate-100 align-top">
                <td className="py-1">{f.name}</td>
                <td>
                  {f.receive} {f.unit}
                  {Object.entries(f.free || {}).map(([origin, qty]) => (
                    <span key={origin} className="block text-slate-400">{originOf(origin).label}: {qty}</span>
                  ))}
                </td>
                <td>{f.issue} {f.unit}</td>
                <td>{f.waste} {f.unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={`${card} divide-y divide-slate-100`}>
        <h2 className="font-bold text-sm pb-2">Records</h2>
        {!data.moves.length && <p className="text-slate-400 pt-2">No records for these dates.</p>}
        {data.moves.map((m) => (
          <div key={m._id} className={`flex justify-between gap-3 py-2 ${m.reversedAt ? "opacity-50 line-through" : ""}`}>
            <span>
              {m.date} · {TYPES[m.type]} {m.item?.name} <b>{m.qty > 0 ? "+" : ""}{m.qty} {m.item?.unit}</b>
              <span className="block text-slate-400">
                {[fromOf(m), m.supplier, m.service?.meal,
                  m.service?.eaters && `${m.service.eaters} eating${m.service.staff ? ` (${m.service.staff} staff)` : ""}`,
                  m.note, m.byName].filter(Boolean).join(", ")}
              </span>
            </span>
            {!m.reversedAt && m.type !== "reversal" && (
              <button className="text-red-600 font-semibold" onClick={() => setReversing(m)}>Reverse</button>
            )}
          </div>
        ))}
      </div>

      {reversing && (
        <FormModal title={`Reverse: ${reversing.item?.name}`} submit="Reverse record"
          fields={[{ name: "reason", label: "Reason", required: true }]}
          onSubmit={(v) => API.post(`/kitchen/moves/${reversing._id}/reverse`, v)}
          onClose={() => setReversing(null)}
          onDone={() => { reloadReport(); reloadMoves(); }} />
      )}
    </div>
  );
}
