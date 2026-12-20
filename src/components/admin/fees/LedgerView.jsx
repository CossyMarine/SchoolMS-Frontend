// src/components/admin/fees/LedgerView.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { printHTML, receiptHTML, ledgerHTML, fmtDate } from "../../../utils/printDoc";
import { card, btn, btnO, inp, lbl, kes, errMsg, dateOnly, METHOD_LABEL, Stat } from "./shared";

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

  const printReceipt = (p) =>
    printHTML(receiptHTML({ school, p, balanceLabel: "Current balance", balance: rosterById.get(p.student.id)?.balance ?? 0 }));

  const exportXLSX = async () => {
    const XLSX = await import("xlsx");
    const data = rows.map((p) => ({
      Date: dateOnly(p.date), Receipt: p.receiptNumber, "Adm No": p.student.admissionNumber, Student: p.student.name,
      Class: p.student.className, Method: METHOD_LABEL[p.method] || p.method, Sponsor: p.sponsor || "", Reference: p.reference,
      Amount: p.amount, Status: p.status === "reversed" ? "REVERSED" : "OK", "Recorded by": p.recordedBy,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "Ledger");
    XLSX.writeFile(wb, `transactions-${f.from}_to_${f.to}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <div className={`${card} p-4 print:hidden`}>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <label className={lbl}>From<input type="date" value={f.from} onChange={set("from")} className={`${inp} mt-1`} /></label>
          <label className={lbl}>To<input type="date" value={f.to} onChange={set("to")} className={`${inp} mt-1`} /></label>
          <label className={lbl}>
            Method
            <select value={f.method} onChange={set("method")} className={`${inp} mt-1`}>
              <option value="">All</option>
              {Object.entries(METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className={`${lbl} col-span-2`}>
            Search
            <input value={f.q} onChange={set("q")} placeholder="Receipt, adm, name, reference..." className={`${inp} mt-1`} />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Received" value={by(() => true)} />
        <Stat label="Receipts" value={ok.length} />
        <Stat label="From parents" value={by((p) => p.method !== "sponsor")} />
        <Stat label="From sponsors" value={by((p) => p.method === "sponsor")} />
        <Stat label="M-Pesa" value={by((p) => p.method === "mpesa")} />
      </div>

      <div className="flex gap-2 justify-end print:hidden">
        <button onClick={() => printHTML(ledgerHTML({ school, from: f.from, to: f.to, rows }))} className={btn}><i className="fa-solid fa-print text-orange-500 mr-1" />Print</button>
        <button onClick={exportXLSX} className={btnO}><i className="fa-solid fa-file-excel mr-1" />Export Excel</button>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Date</th><th className="px-4 py-3">Receipt</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Class</th>
              <th className="px-4 py-3">Method</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3 text-right print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="p-6 text-center text-slate-400">Loading…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="p-6 text-center text-slate-400">No transactions in this period</td></tr>
            ) : (
              rows.slice(0, SHOW).map((p) => (
                <tr key={p.id} className={p.status === "reversed" ? "line-through text-slate-400" : "hover:bg-slate-50"} title={p.reversalReason ? `Reversed: ${p.reversalReason}` : undefined}>
                  <td className="px-4 py-2">{fmtDate(p.date)}</td>
                  <td className="px-4 py-2 font-mono">{p.receiptNumber}</td>
                  <td className="px-4 py-2">{p.student.admissionNumber} · {p.student.name}</td>
                  <td className="px-4 py-2">{p.student.className}</td>
                  <td className="px-4 py-2">{METHOD_LABEL[p.method] || p.method}{p.sponsor ? ` · ${p.sponsor}` : ""}</td>
                  <td className="px-4 py-2">{p.reference}</td>
                  <td className="px-4 py-2 font-semibold">{kes(p.amount)}</td>
                  <td className="px-4 py-2 text-right print:hidden">
                    <button onClick={() => printReceipt(p)} className="text-orange-600 font-semibold">Receipt</button>
                    {isAdmin && p.status !== "reversed" && <button onClick={() => onReverse(p)} className="text-red-500 ml-2">Reverse</button>}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {rows.length > SHOW && (
          <p className="px-4 py-3 text-xs text-slate-500 border-t border-slate-100">Showing the newest {SHOW} of {rows.length}. Narrow the dates or search to see the rest, or export to Excel for the full list.</p>
        )}
      </div>
    </div>
  );
}
