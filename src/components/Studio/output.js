export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const PAPER_CSS = `
.studio-paper{font:15px/1.55 Georgia,serif;color:#111;overflow-x:auto}
.studio-paper h2{font-size:20px;font-weight:700}
.studio-paper ul{list-style:disc;padding-left:24px}.studio-paper ol{list-style:decimal;padding-left:24px}
.studio-paper table{width:100%;border-collapse:collapse}.studio-paper td{border:1px solid #555;padding:5px;min-width:40px}
.studio-paper img{display:inline-block;max-width:100%}.studio-paper img.picked{outline:3px solid #FF5722}
.studio-paper .pb{border-top:2px dashed #aaa;margin:16px 0}`;

export const head = (s = {}) =>
  `<div style="text-align:center;border-bottom:3px double #1E293B;padding-bottom:8px;margin-bottom:18px">${
    s?.logoUrl ? `<img src="${esc(s.logoUrl)}" height="70" style="height:70px">` : ""
  }<div style="font-size:22px;font-weight:700">${esc(s?.name)}</div><i>${esc(s?.motto)}</i><div style="font-size:12px">${
    [s?.address, s?.phone, s?.email].filter(Boolean).map(esc).join(" · ")}</div></div>`;

export const foot = (p) =>
  p?.footer ? `<div style="border-top:1px solid #999;margin-top:30px;font-size:12px;text-align:center">${esc(p.footer)}</div>` : "";

const whole = (doc, school, profile, css) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>${esc(doc.title)}</title><style>${css}</style></head><body><div class="studio-paper">${
    doc.status === "Draft" ? '<p style="color:#c00;text-align:center"><b>DRAFT · NOT OFFICIAL</b></p>' : ""
  }${head(school)}${doc.html}${foot(profile)}</div></body></html>`;

export function printDoc(doc, school, profile) {
  const margin = { Narrow: 10, Normal: 20, Wide: 30 }[doc.margin];
  const css = `${PAPER_CSS}@page{size:${doc.paper} ${doc.orient.toLowerCase()};margin:${margin}mm;@bottom-center{content:"Page " counter(page) " of " counter(pages);font-size:10px}}body{margin:0}.studio-paper{overflow:visible}.studio-paper .pb{break-after:page;border:0}`;
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0";
  frame.onload = () => {
    frame.contentWindow.onafterprint = () => frame.remove();
    frame.contentWindow.print();
  };
  frame.srcdoc = whole(doc, school, profile, css);
  document.body.appendChild(frame);
}

export function wordDoc(doc, school, profile) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([whole(doc, school, profile, PAPER_CSS)], { type: "application/msword" }));
  a.download = `${doc.title}.doc`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function emailDoc(doc) {
  const d = new DOMParser().parseFromString(doc.html.replace(/<br\s*\/?>|<\/(p|h2|li|tr)>/g, "$&\n"), "text/html");
  window.location.href = `mailto:?subject=${encodeURIComponent(`${doc.title} ${doc.refNo || ""}`)}&body=${encodeURIComponent(d.body.textContent.slice(0, 1500))}`;
}
