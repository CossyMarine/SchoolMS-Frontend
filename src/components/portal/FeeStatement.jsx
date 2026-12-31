// src/components/portal/FeeStatement.jsx
import { useEffect, useState } from "react";
import API from "../../api/axios";
import { printHTML, receiptHTML, money, fmtDate } from "../../utils/printDoc";

const METHOD = { mpesa: "M-Pesa", cash: "Cash", bank: "Bank", cheque: "Cheque", other: "Other", sponsor: "Sponsor", bursary: "Bursary", scholarship: "Scholarship" };
const TONE = {
  Paid: "bg-emerald-50 text-emerald-700",
  "Part-paid": "bg-amber-50 text-amber-700",
  Due: "bg-red-50 text-red-700",
  Upcoming: "bg-slate-100 text-slate-600",
};
const card = "bg-white border border-slate-200 rounded-xl p-4";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const total = (rows, k) => rows.reduce((t, r) => t + r[k], 0);

const table = (heads, rows) =>
  `<table style="width:100%;font-size:12px;margin-top:12px">
    <tr style="background:#f1f5f9;text-align:left">${heads.map((h) => `<th style="padding:6px">${h}</th>`).join("")}</tr>
    ${rows.map((r) => `<tr style="border-bottom:1px solid #e2e8f0">${r.map((c) => `<td style="padding:6px">${c}</td>`).join("")}</tr>`).join("")}
  </table>`;

const page = (school, student, title, body) =>
  `<div class="pg">
    <div style="display:flex;justify-content:space-between;border-bottom:2px solid #f97316;padding-bottom:10px">
      <div><b style="font-size:18px">${esc(school?.name)}</b><br><span style="font-size:11px">${esc([school?.address, school?.phone].filter(Boolean).join(" · "))}</span></div>
      <b style="color:#ea580c">${esc(title)}</b>
    </div>
    <p style="font-size:12px">${esc(student.name)} · ${esc(student.admissionNumber)} · ${esc(student.className)}</p>
    ${body}
    <p style="font-size:10px;color:#94a3b8">Printed ${fmtDate(new Date())}</p>
  </div>`;

export default function FeeStatement({ studentId }) {
  const [data, setData] = useState(null);
  const [school, setSchool] = useState(null);
  const [student, setStudent] = useState(null);
  const [scope, setScope] = useState(""); // "" = whole year
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setData(null);
    setStudent(null);
    setError(false);
    setScope("");
    Promise.all([
      API.get(`/fees/student/${studentId}`),
      API.get("/students/me"),
      API.get("/school-config"),
    ])
      .then(([fees, me, config]) => {
        if (!alive) return;
        const s = me.data.students.find((x) => x._id === studentId);
        setStudent({
          name: s ? `${s.firstName} ${s.lastName}` : "",
          admissionNumber: s?.admissionNumber || "",
          className: `${s?.class?.name || ""} ${s?.stream || ""}`.trim(),
        });
        setSchool(config.data.school);
        setData(fees.data);
      })
      .catch(() => alive && setError(true));
    return () => { alive = false; };
  }, [studentId]);

  if (error) return <p className="text-sm text-red-600">Couldn't load the fee statement.</p>;
  if (!data || !student) return <p className="text-sm text-slate-400">Loading…</p>;

  const { summary, terms, extras, opening, invoices, payments } = data;
  const year = summary.academicYear;
  const inScope = (x) => (scope ? x.academicYear === year && x.term === scope : true);
  const title = scope ? `${scope} ${year}` : `${year || ""} whole year`;
  const linesOf = (term) =>
    invoices
      .filter((i) => i.academicYear === year && i.term === term)
      .flatMap((i) => i.lineItems.filter((li) => !li.separate));

  const printInvoice = () => {
    const rows = invoices.filter(inScope).flatMap((i) =>
      i.lineItems
        .filter((li) => !li.separate)
        .map((li) => ({
          label: `${li.name} (${i.term} ${i.academicYear})`,
          current: i.academicYear === year,
          billed: li.amountExpected,
          paid: li.amountPaid,
          balance: Math.max(0, li.amountExpected - li.amountPaid),
        }))
        .filter((l) => l.current || l.balance > 0)
    );
    const extraRows = extras
      .filter((x) => inScope(x) && (x.academicYear === year || x.balance > 0))
      .map((x) => ({ ...x, label: `${x.name} (${x.term} ${x.academicYear})` }));
    const heads = ["Item", "Billed", "Paid", "Balance"];
    const toRow = (l) => [esc(l.label), money(l.billed), money(l.paid), money(l.balance)];
    printHTML(page(school, student, `FEE INVOICE · ${title}`,
      table(heads, rows.map(toRow).concat([["<b>School fees</b>", money(total(rows, "billed")), money(total(rows, "paid")), `<b>${money(total(rows, "balance"))}</b>`]])) +
      (extraRows.length ? `<p style="font-size:12px"><b>Extra charges (separate)</b></p>${table(heads, extraRows.map(toRow))}` : "")
    ));
  };

  const printPaid = () => {
    const ids = new Set(invoices.filter((i) => i.academicYear === year && inScope(i)).map((i) => i._id));
    const rows = payments
      .map((p) => ({ ...p, part: p.allocations.filter((a) => ids.has(a.invoice)).reduce((t, a) => t + a.amount, 0) }))
      .filter((p) => p.part > 0)
      .reverse();
    printHTML(page(school, student, `PAYMENTS RECEIVED · ${title}`,
      table(
        ["Date", "Receipt", "Method", "Reference", "Amount"],
        rows
          .map((p) => [fmtDate(p.paymentDate), esc(p.receiptNumber), METHOD[p.method] || esc(p.method), esc(p.reference), money(p.part)])
          .concat([["<b>Total</b>", "", "", "", `<b>${money(total(rows, "part"))}</b>`]])
      )
    ));
  };

  const printOne = (p) =>
    printHTML(receiptHTML({
      school,
      p: { ...p, date: p.paymentDate, student },
      balanceLabel: "School fees balance today",
      balance: summary.dueNow + summary.upcoming,
    }));

  return (
    <div className="space-y-4 text-sm">
      <div className={card}>
        <p className="text-xs text-slate-500">Due now</p>
        <p className={`text-3xl font-bold ${summary.dueNow > 0 ? "text-red-600" : "text-emerald-600"}`}>
          {summary.dueNow > 0 ? money(summary.dueNow) : "Nothing due"}
        </p>
        {summary.arrearsBF > 0 && <p className="text-xs text-red-600">Includes {money(summary.arrearsBF)} from earlier years</p>}
        {summary.credit > 0 && <p className="text-xs text-emerald-700">Credit carried forward: {money(summary.credit)}</p>}
        <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100">
          {[["Year's fees", summary.yearBilled], ["Paid", summary.yearPaid], ["Rest of year", summary.upcoming]].map(([label, v]) => (
            <div key={label}>
              <p className="text-[11px] text-slate-500">{label}</p>
              <p className="font-bold text-xs">{money(v)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className={card}>
        <h3 className="font-bold mb-2">School fees {year}</h3>
        {!terms.length && <p className="text-xs text-slate-400">Not billed yet</p>}
        {terms.map((t) => (
          <details key={t.term} className="border-b border-slate-100 last:border-0 py-2">
            <summary className="flex items-center gap-2 cursor-pointer text-xs">
              <b className="flex-1">{t.term}</b>
              <span className="text-slate-500">{money(t.paid)} of {money(t.billed)}</span>
              <span className={`px-2 py-0.5 rounded-full font-semibold ${TONE[t.status]}`}>{t.status}</span>
            </summary>
            {linesOf(t.term).map((li) => (
              <div key={li._id} className="flex justify-between gap-3 text-xs text-slate-500 pt-1">
                <span>{li.name}</span>
                <span>{money(li.amountExpected)}</span>
              </div>
            ))}
          </details>
        ))}
      </div>

      {extras.length > 0 && (
        <div className={card}>
          <h3 className="font-bold mb-2">Extra charges</h3>
          {extras.map((x) => (
            <div key={`${x.feeId}${x.academicYear}${x.term}`} className="flex gap-2 text-xs py-1">
              <span className="flex-1">{x.name} <span className="text-slate-400">{x.term} {x.academicYear}</span></span>
              <span className={x.balance ? "text-amber-700" : "text-emerald-600"}>{x.balance ? `${money(x.balance)} owed` : "Paid"}</span>
            </div>
          ))}
        </div>
      )}

      {opening.map((o) => (
        <div key={`${o.academicYear}${o.term}`} className={`${card} text-xs`}>
          <h3 className="font-bold text-sm mb-1">Before the system</h3>
          <p>{o.billed != null && `Billed ${money(o.billed)}, paid ${money(o.paid)}, `}balance {money(o.balance)}</p>
          <p className="text-slate-500">Recorded {fmtDate(o.at)}</p>
        </div>
      ))}

      <div className={card}>
        <h3 className="font-bold mb-2">Print</h3>
        <div className="flex flex-wrap gap-2 mb-3">
          {["", ...terms.map((t) => t.term)].map((t) => (
            <button key={t} onClick={() => setScope(t)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${scope === t ? "bg-orange-500 border-orange-500 text-white" : "border-slate-300 text-slate-600"}`}>
              {t || "Whole year"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={printInvoice} className="rounded-lg bg-orange-500 text-white py-2 text-xs font-semibold">Invoice</button>
          <button onClick={printPaid} className="rounded-lg border border-slate-300 py-2 text-xs font-semibold">Payments received</button>
        </div>
      </div>

      <div className={card}>
        <h3 className="font-bold mb-2">Payments</h3>
        {!payments.length && <p className="text-xs text-slate-400">No payments yet</p>}
        {payments.map((p) => (
          <div key={p._id} className="flex items-center gap-2 border-b border-slate-100 last:border-0 py-2 text-xs">
            <div className="flex-1 min-w-0">
              <p className="font-bold">{money(p.amount)}</p>
              <p className="text-slate-500 truncate">{fmtDate(p.paymentDate)} · {METHOD[p.method] || p.method} · {p.receiptNumber}</p>
            </div>
            <button onClick={() => printOne(p)} className="text-orange-600 font-semibold">Receipt</button>
          </div>
        ))}
      </div>
    </div>
  );
}
