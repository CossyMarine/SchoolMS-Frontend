// src/components/admin/fees/LedgerView.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import ExportPreview from "../../ExportPreview";
import { Chip } from "../exams/examKit";
import { printHTML, receiptHTML, fmtDate } from "../../../utils/printDoc";
import { card, inp, lbl, kes, errMsg, dateOnly, METHOD_LABEL, Stat } from "./shared";

const SHOW = 200;

export default function LedgerView({ school, isAdmin, rosterById, refreshKey, onReverse }) {
  const Y = new Date().getFullYear();
  const [f, setF] = useState({ from: `${Y}-01-01`, to: `${Y}-12-31`, method: "", q: "" });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await API.get("/fees/payments", {
          params: { from: f.from || undefined, to: f.to || undefined, method: f.method || undefined, q: f.q.trim() || undefined },
        });
        setRows(res.data.payments);
      } catch (err) {
        toast.error(errMsg(err, "Failed to load transactions"));
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [f, refreshKey]);

  const ok = rows.filter((p) => p.status !== "reversed");
  const by = (fn) => kes(ok.filter(fn).reduce((a, p) => a + p.amount, 0));
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const method = (p) => `${METHOD_LABEL[p.method] || p.method}${p.sponsor ? ` · ${p.sponsor}` : ""}`;

  const printReceipt = (p) =>
    printHTML(receiptHTML({ school, p, balanceLabel: "Current balance", balance: rosterById.get(p.student.id)?.balance ?? 0 }));

  const exportRows = [
    ...rows.map((p) => [dateOnly(p.date), p.receiptNumber, p.student.admissionNumber, p.student.name, p.student.className,
      method(p), p.reference || "", p.amount, p.status === "reversed" ? "REVERSED" : "OK"]),
    ["", "", "", "TOTAL (excluding reversed)", "", "", "", ok.reduce((a, p) => a + p.amount, 0), ""],
  ];

  return (
    <div className="space-y-4">
      <div className={`${card} p-4 space-y-3 print:hidden`}>
        <div className="grid grid-cols-2 gap-3">
          <label className={lbl}>From<input type="date" value={f.from} onChange={set("from")} className={`${inp} mt-1`} /></label>
          <label className={lbl}>To<input type="date" value={f.to} onChange={set("to")} className={`${inp} mt-1`} /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          {[["", "All methods"], ...Object.entries(METHOD_LABEL)].map(([key, label]) => (
            <Chip key={key} on={f.method === key} onClick={() => setF((p) => ({ ...p, method: key }))}>{label}</Chip>
          ))}
        </div>
        <input value={f.q} onChange={set("q")} placeholder="Search receipt, adm, name or reference" className={inp} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Received" value={by(() => true)} />
        <Stat label="Receipts" value={ok.length} />
        <Stat label="From parents" value={by((p) => p.method !== "sponsor")} />
        <Stat label="From sponsors" value={by((p) => p.method === "sponsor")} />
        <Stat label="M-Pesa" value={by((p) => p.method === "mpesa")} />
      </div>

      <div className="flex justify-end print:hidden">
        <ExportPreview
          title={`Fee transactions, ${f.from} to ${f.to}`}
          columns={["Date", "Receipt", "Adm No", "Student Name", "Class", "Method", "Reference", "Amount (KES)", "Status"]}
          rows={exportRows}
          disabled={loading || !rows.length}
        />
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>{["Date", "Receipt", "Student", "Class", "Method", "Reference", "Amount", "Actions"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="p-6 text-center text-slate-400">Loading…</td></tr>
            ) : !rows.length ? (
              <tr><td colSpan={8} className="p-6 text-center text-slate-400">No transactions in this period</td></tr>
            ) : (
              rows.slice(0, SHOW).map((p) => (
                <tr key={p.id} className={p.status === "reversed" ? "line-through text-slate-400" : "hover:bg-slate-50"} title={p.reversalReason ? `Reversed: ${p.reversalReason}` : undefined}>
                  <td className="px-4 py-2">{fmtDate(p.date)}</td>
                  <td className="px-4 py-2 font-mono">{p.receiptNumber}</td>
                  <td className="px-4 py-2">{p.student.admissionNumber} · {p.student.name}</td>
                  <td className="px-4 py-2">{p.student.className}</td>
                  <td className="px-4 py-2">{method(p)}</td>
                  <td className="px-4 py-2">{p.reference}</td>
                  <td className="px-4 py-2 font-semibold">{kes(p.amount)}</td>
                  <td className="px-4 py-2">
                    <button onClick={() => printReceipt(p)} className="text-orange-600 font-semibold">Receipt</button>
                    {isAdmin && p.status !== "reversed" && <button onClick={() => onReverse(p)} className="text-red-500 ml-2">Reverse</button>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {rows.length > SHOW && (
          <p className="px-4 py-3 text-xs text-slate-500 border-t border-slate-100">Showing the newest {SHOW} of {rows.length}. The download includes them all, up to 3,000 rows.</p>
        )}
      </div>
    </div>
  );
}
