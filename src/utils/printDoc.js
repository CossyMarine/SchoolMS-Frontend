// src/utils/printDoc.js — printable receipts, statements and invoices
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export const money = (n) => `KES ${Math.round(n || 0).toLocaleString("en-KE")}`;
export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

const METHOD = { mpesa: "M-Pesa", cash: "Cash", bank: "Bank", cheque: "Cheque", other: "Other", sponsor: "Sponsor" };

export function printHTML(html) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(`<!doctype html><html><head><title>Print</title><style>
    body{margin:0;font-family:Inter,Arial,sans-serif;color:#0f172a}
    .pg{page-break-after:always;padding:24px;max-width:720px;margin:0 auto}
    .pg:last-child{page-break-after:auto}
    table{border-collapse:collapse}
  </style></head><body>${html}</body></html>`);
  doc.close();
  frame.contentWindow.onafterprint = () => setTimeout(() => frame.remove(), 500);
  setTimeout(() => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
  }, 150);
}

const head = (school, title) =>
  `<div style="display:flex;justify-content:space-between;border-bottom:2px solid #f97316;padding-bottom:10px;margin-bottom:14px">
    <div><div style="font-size:18px;font-weight:700">${esc(school?.name)}</div>
    <div style="font-size:11px;color:#64748b">${school?.motto ? `${esc(school.motto)}<br>` : ""}${esc([school?.address, school?.phone].filter(Boolean).join(" · "))}</div></div>
    <div style="font-size:16px;font-weight:700;color:#ea580c;text-align:right">${title}</div></div>`;

const kv = (rows) =>
  `<table style="width:100%;font-size:12px">${rows
    .map(([k, v]) => `<tr><td style="padding:5px 0;color:#64748b;width:38%">${k}</td><td style="padding:5px 0;font-weight:600">${v}</td></tr>`)
    .join("")}</table>`;

const tdoc = ({ school, title, info = [], heads, rows, foot }) =>
  `<div class="pg">${head(school, title)}${info.length ? kv(info) : ""}
    <table style="width:100%;font-size:11px;margin-top:14px"><tr style="background:#f1f5f9;text-align:left">${heads
      .map((h) => `<th style="padding:6px">${h}</th>`)
      .join("")}</tr>${rows
      .map((r) => `<tr style="border-bottom:1px solid #e2e8f0">${r.map((c) => `<td style="padding:6px">${c}</td>`).join("")}</tr>`)
      .join("")}</table>
    <p style="margin-top:16px;font-size:10px;color:#94a3b8">${foot}</p></div>`;

const printed = () => `Printed ${fmtDate(new Date())}`;

// p: ledger entry { receiptNumber, date, method, reference, amount, status, sponsor, recordedBy, student:{admissionNumber,name,className} }
export const receiptHTML = ({ school, p, balanceLabel = "Balance", balance }) => {
  const from = p.sponsor ? `${esc(p.sponsor)} (sponsor of ${esc(p.student.name)})` : esc(p.student.name);
  return `<div class="pg" style="max-width:600px">${head(school, "FEE RECEIPT")}${kv([
    ["Receipt no", esc(p.receiptNumber)],
    ["Date", fmtDate(p.date)],
    ["Received from", from],
    ["Adm no / Class", `${esc(p.student.admissionNumber)} · ${esc(p.student.className)}`],
    ["Method", `${METHOD[p.method] || esc(p.method)}${p.reference ? ` · ${esc(p.reference)}` : ""}`],
    [
      "Amount received",
      `<span style="font-size:16px">${money(p.amount)}</span>${p.status === "reversed" ? ' <b style="color:#dc2626">(REVERSED)</b>' : ""}`,
    ],
    [balanceLabel, money(balance)],
  ])}<p style="margin-top:34px;font-size:11px;color:#64748b">Received by: ${esc(p.recordedBy || "")} ........................ Signature / stamp</p></div>`;
};

// s: roster row. rows: payments with balanceAfter, already filtered to the period.
export const statementHTML = ({ school, s, from, to, rows }) => {
  const ok = rows.filter((p) => p.status !== "reversed");
  const info = [
    ["Student", esc(s.name)],
    ["Adm no / Class", `${esc(s.admissionNumber)} · ${esc(s.className)}${s.stream ? ` ${esc(s.stream)}` : ""}`],
    ["Period", `${fmtDate(from)} to ${fmtDate(to)}`],
    ["Fees billed", money(s.billed)],
  ];
  if (s.sponsor) {
    info.push(["Sponsorship", `${esc(s.sponsor.name)} · ${money(s.pledge)} (${money(s.sponsorOutstanding)} outstanding from sponsor)`]);
  }
  info.push(
    ["Total paid", money(s.paid)],
    ["Balance due", `<span style="color:${s.balance > 0 ? "#dc2626" : "#16a34a"}">${s.balance > 0 ? money(s.balance) : "Cleared"}</span>`]
  );
  if (s.sponsor) info.push(["Payable by parent", money(s.parentDue)]);

  return tdoc({
    school,
    title: "FEE STATEMENT",
    info,
    heads: ["Date", "Receipt", "Method", "Reference", "Amount", "Balance"],
    rows: ok
      .map((p) => [fmtDate(p.date), esc(p.receiptNumber), METHOD[p.method] || esc(p.method), esc(p.reference), money(p.amount), money(p.balanceAfter)])
      .concat([["<b>Total in period</b>", "", "", "", `<b>${money(ok.reduce((t, p) => t + p.amount, 0))}</b>`, ""]]),
    foot: printed(),
  });
};

export const sponsorInvoiceHTML = ({ school, sponsor }) => {
  const list = sponsor.students.filter((s) => s.outstanding > 0);
  return tdoc({
    school,
    title: "SPONSOR INVOICE",
    info: [
      ["Sponsor", esc(sponsor.name)],
      ["Contact", esc([sponsor.contact, sponsor.phone, sponsor.email].filter(Boolean).join(" · "))],
      ["Date", fmtDate(new Date())],
      ["Total due", money(list.reduce((t, s) => t + s.outstanding, 0))],
    ],
    heads: ["Adm", "Student", "Class", "Pledged", "Received", "Due"],
    rows: list.map((s) => [esc(s.admissionNumber), esc(s.name), esc(s.className), money(s.pledge), money(s.received), money(s.outstanding)]),
    foot: "Please quote the invoice date as payment reference.",
  });
};

export const remittanceHTML = ({ school, sponsor, date, reference, amount, payments }) =>
  tdoc({
    school,
    title: "SPONSOR REMITTANCE",
    info: [
      ["Received from", esc(sponsor.name)],
      ["Date", fmtDate(date)],
      ["Reference", esc(reference) || "—"],
      ["Amount", money(amount)],
    ],
    heads: ["Receipt", "Adm", "Student", "Amount"],
    rows: payments.map((p) => [esc(p.receiptNumber), esc(p.admissionNumber), esc(p.name), money(p.amount)]),
    foot: `Allocated across ${payments.length} students.`,
  });

export const ledgerHTML = ({ school, from, to, rows }) => {
  const ok = rows.filter((p) => p.status !== "reversed");
  return tdoc({
    school,
    title: "TRANSACTIONS",
    info: [
      ["Period", `${fmtDate(from)} to ${fmtDate(to)}`],
      ["Receipts", ok.length],
      ["Total", money(ok.reduce((t, p) => t + p.amount, 0))],
    ],
    heads: ["Date", "Receipt", "Student", "Method", "Reference", "Amount"],
    rows: ok.map((p) => [fmtDate(p.date), esc(p.receiptNumber), `${esc(p.student.admissionNumber)} ${esc(p.student.name)}`, METHOD[p.method] || esc(p.method), esc(p.reference), money(p.amount)]),
    foot: printed(),
  });
};
