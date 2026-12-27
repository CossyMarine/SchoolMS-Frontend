import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QRCodeSVG } from "qrcode.react";
import { printHTML } from "../../utils/printDoc";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function printLabels(copies, title) {
  const labels = copies.map((c) => {
    const svg = renderToStaticMarkup(createElement(QRCodeSVG, { value: c.code, size: 72, level: "M", marginSize: 2 }));
    return `<div style="text-align:center;break-inside:avoid;font-size:10px">${esc(title)}<br>${svg}<br><b style="font-family:monospace">${esc(c.code)}</b></div>`;
  });
  printHTML(`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px">${labels.join("")}</div>`);
}

export function printClearance(person, d) {
  const out = d.issues.filter((i) => i.status === "issued").map((i) => `<li>${esc(i.book?.title)} (${esc(i.copyCode)})</li>`);
  printHTML(`<div class="pg"><h2>Library Clearance</h2>
    <p><b>${esc(person.name)}</b> · ${esc(person.ref)}</p>
    <h3>${d.cleared ? "CLEARED" : "NOT CLEARED"}</h3>
    <p>Books out: ${d.booksOut}<br>Balance: KES ${d.balance}</p><ul>${out.join("")}</ul>
    <p style="margin-top:48px">Librarian: ______________ &nbsp; Date: ______________</p></div>`);
}
