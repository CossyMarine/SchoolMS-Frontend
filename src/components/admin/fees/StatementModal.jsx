// src/components/admin/fees/StatementModal.jsx — year summary, terms, extras, earlier record, printing
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { printHTML, receiptHTML, money, fmtDate } from "../../../utils/printDoc";
import { btn, btnO, inp, kes, errMsg, METHOD_LABEL, Modal } from "./shared";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const TONE = {
  Paid: "bg-emerald-50 text-emerald-700",
  "Part-paid": "bg-amber-50 text-amber-700",
  Due: "bg-red-50 text-red-700",
  Upcoming: "bg-slate-100 text-slate-600",
};
const total = (rows, k) => rows.reduce((t, r) => t + r[k], 0);

const table = (heads, rows) =>
  `<table style="width:100%;font-size:12px;border-collapse:collapse;margin-top:12px">
    <tr style="background:#f1f5f9;text-align:left">${heads.map((h) => `<th style="padding:6px">${h}</th>`).join("")}</tr>
    ${rows.map((r) => `<tr style="border-bottom:1px solid #e2e8f0">${r.map((c) => `<td style="padding:6px">${c}</td>`).join("")}</tr>`).join("")}
  </table>`;

const page = (school, s, title, body) =>
  `<div class="pg">
    <div style="display:flex;justify-content:space-between;border-bottom:2px solid #f97316;padding-bottom:10px">
      <div><b style="font-size:18px">${esc(school?.name)}</b><br><span style="font-size:11px">${esc([school?.address, school?.phone].filter(Boolean).join(" · "))}</span></div>
      <b style="color:#ea580c">${esc(title)}</b>
    </div>
    <p style="font-size:12px">${esc(s.name)} · ${esc(s.admissionNumber)} · ${esc(s.className)} ${esc(s.stream)}</p>
    ${body}
    <p style="font-size:10px;color:#94a3b8">Printed ${fmtDate(new Date())}</p>
  </div>`;

export function StatementModal({ student: s, school, isAdmin, refreshKey, onClose, onPay, onReverse }) {
  const [data, setData] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [scope, setScope] = useState(""); // "" = whole year

  useEffect(() => {
    Promise.all([
      API.get(`/fees/student/${s.id}`),
      API.get("/fees/payments", { params: { studentId: s.id, limit: 500 } }),
    ])
      .then(([a, b]) => { setData(a.data); setLedger(b.data.payments); })
      .catch((err) => toast.error(errMsg(err, "Failed to load statement")));
  }, [s.id, refreshKey]);

  const subtitle = `${s.admissionNumber} · ${s.className}${s.stream ? ` ${s.stream}` : ""}`;
  if (!data) {
    return <Modal title={s.name} subtitle={subtitle} onClose={onClose} wide><p className="text-slate-400">Loading…</p></Modal>;
  }

  const { summary, terms, extras, opening, invoices, payments } = data;
  const year = summary.academicYear;
  const chosen = invoices.filter((i) => (scope ? i.academicYear === year && i.term === scope : true));
  const lines = chosen.flatMap((i) =>
    i.lineItems
      .filter((li) => !li.separate)
      .map((li) => ({
        label: `${li.name} (${i.term} ${i.academicYear})`,
        current: i.academicYear === year,
        billed: li.amountExpected,
        paid: li.amountPaid,
        balance: Math.max(0, li.amountExpected - li.amountPaid),
      }))
      // this year in full, plus anything still unpaid from earlier years
      .filter((l) => l.current || l.balance > 0)
  );
  const title = scope ? `${scope} ${year}` : `${year || ""} whole year`;

  const printInvoice = () => {
    const extraRows = extras.filter((x) => (scope ? x.academicYear === year && x.term === scope : x.academicYear === year || x.balance > 0));
    const heads = ["Item", "Billed", "Paid", "Balance"];
    const toRow = (l) => [esc(l.label), money(l.billed), money(l.paid), money(l.balance)];
    printHTML(page(school, s, `FEE INVOICE · ${title}`,
      table(heads, lines.map(toRow).concat([["<b>School fees</b>", money(total(lines, "billed")), money(total(lines, "paid")), `<b>${money(total(lines, "balance"))}</b>`]])) +
      (extraRows.length
        ? `<p style="font-size:12px;margin-bottom:0"><b>Extra charges (separate)</b></p>` +
          table(heads, extraRows.map((x) => toRow({ ...x, label: `${x.name} (${x.term} ${x.academicYear})` })))
        : "")
    ));
  };

  const printReceipts = () => {
    const ids = new Set(invoices.filter((i) => i.academicYear === year && (!scope || i.term === scope)).map((i) => i._id));
    const rows = payments
      .map((p) => ({ ...p, part: p.allocations.filter((a) => ids.has(a.invoice)).reduce((t, a) => t + a.amount, 0) }))
      .filter((p) => p.part > 0)
      .reverse();
    if (!rows.length) return toast.info("Nothing paid for this period yet");
    printHTML(page(school, s, `PAYMENTS RECEIVED · ${title}`,
      table(
        ["Date", "Receipt", "Method", "Reference", "Amount"],
        rows
          .map((p) => [fmtDate(p.paymentDate), esc(p.receiptNumber), esc(METHOD_LABEL[p.method] || p.method), esc(p.reference), money(p.part)])
          .concat([["<b>Total</b>", "", "", "", `<b>${money(total(rows, "part"))}</b>`]])
      )
    ));
  };

  const printOne = (p) =>
    printHTML(receiptHTML({
      school,
      p: { ...p, student: { admissionNumber: s.admissionNumber, name: s.name, className: s.className } },
      balanceLabel: "School fees balance today",
      balance: summary.dueNow + summary.upcoming,
    }));

  const cards = [
    ["Year's fees", summary.yearBilled],
    ["Paid", summary.yearPaid],
    ["Due now", summary.dueNow],
    ["Rest of year", summary.upcoming],
  ];
  const heading = "text-[11px] font-semibold uppercase text-slate-500";

  return (
    <Modal title={s.name} subtitle={subtitle} onClose={onClose} wide>
      <button onClick={() => onPay(s)} className={`${btnO} w-full`}>Record payment</button>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-center">
        {cards.map(([label, v]) => (
          <div key={label} className="bg-slate-50 rounded-lg p-2">
            <p className={heading}>{label}</p>
            <b className="text-sm">{kes(v)}</b>
          </div>
        ))}
      </div>
      {summary.arrearsBF > 0 && <p className="text-red-600">Due now includes {kes(summary.arrearsBF)} from earlier years.</p>}
      {summary.credit > 0 && <p className="text-emerald-700">Credit carried forward: {kes(summary.credit)}</p>}
      {s.sponsor && <p className="text-slate-500">Sponsor: {s.sponsor.name}, pledged {kes(s.pledge)}</p>}

      <p className={heading}>School fees {year}</p>
      {!terms.length && <p className="text-slate-400">Not billed yet</p>}
      {terms.map((t) => (
        <div key={t.term} className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <b className="flex-1">{t.term}</b>
          <span className="text-slate-500">{kes(t.paid)} of {kes(t.billed)}</span>
          <span className={`px-2 py-0.5 rounded-full font-semibold ${TONE[t.status]}`}>{t.status}</span>
        </div>
      ))}

      {extras.length > 0 && <p className={heading}>Extra charges</p>}
      {extras.map((x) => (
        <div key={`${x.feeId}${x.academicYear}${x.term}`} className="flex gap-2">
          <span className="flex-1">{x.name} <span className="text-slate-400">{x.term} {x.academicYear}</span></span>
          <span className={x.balance ? "text-amber-700" : "text-emerald-600"}>{x.balance ? `${kes(x.balance)} owed` : "Paid"}</span>
        </div>
      ))}

      {opening.map((o) => (
        <div key={`${o.academicYear}${o.term}`} className="rounded-lg bg-slate-50 p-2.5">
          <p className="font-semibold">Before the system</p>
          <p>{o.billed !== undefined && `Billed ${kes(o.billed)}, paid ${kes(o.paid)}, `}balance {kes(o.balance)}</p>
          <p className="text-slate-500">Imported {fmtDate(o.at)}{o.byName ? ` by ${o.byName}` : ""}</p>
        </div>
      ))}

      <div className="grid grid-cols-3 gap-2">
        <select value={scope} onChange={(e) => setScope(e.target.value)} className={inp}>
          <option value="">Whole year</option>
          {terms.map((t) => <option key={t.term} value={t.term}>{t.term}</option>)}
        </select>
        <button onClick={printInvoice} className={btn}>Print invoice</button>
        <button onClick={printReceipts} className={btn}>Print receipt</button>
      </div>

      <p className={heading}>Payments</p>
      {!ledger.length && <p className="text-slate-400">No payments yet</p>}
      {ledger.map((p) => (
        <div key={p.id} className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <div className={`flex-1 min-w-0 ${p.status === "reversed" ? "line-through text-slate-400" : ""}`}>
            <p className="font-semibold">{kes(p.amount)}</p>
            <p className="text-slate-500 truncate">{fmtDate(p.date)} · {METHOD_LABEL[p.method] || p.method} · {p.receiptNumber}</p>
          </div>
          <button onClick={() => printOne(p)} className="text-orange-600 font-semibold">Receipt</button>
          {isAdmin && p.status !== "reversed" && <button onClick={() => onReverse(p)} className="text-red-500">Reverse</button>}
        </div>
      ))}
    </Modal>
  );
}
