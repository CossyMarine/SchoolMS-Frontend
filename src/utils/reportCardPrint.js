import { fmtDate } from "./printDoc.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const r1 = (n) => Math.round(n * 10) / 10;

export const autoRemark = (mean) => {
  if (mean >= 80) return "An outstanding performance. Keep up the excellent work and continue aiming high.";
  if (mean >= 70) return "A very good performance. With steady effort, even better results are within reach.";
  if (mean >= 60) return "A good result. More consistent revision will lift the weaker subjects.";
  if (mean >= 50) return "A fair performance. Extra practice, and asking for help early, will make a real difference.";
  return "Below expectations this term. Close support at home and in class is needed to improve.";
};

const th = "padding:6px 8px;text-align:left;font-size:10px;text-transform:uppercase;color:#64748b";
const td = "padding:6px 8px;font-size:11px;border-bottom:1px solid #e2e8f0;vertical-align:top";
const small = "font-size:9px;color:#64748b;margin-top:2px";

export function reportCardHTML({ school, exam, student, card, subjectMeans = {}, remark = "" }) {
  const layout = card?.layout || {};
  const show = (key) => layout[key] !== false;
  const color = /^#[0-9a-f]{6}$/i.test(layout.color) ? layout.color : "#f97316";
  const overall = card?.overall || {};
  const official = card?.official;
  const comps = exam.components || [];
  const results = [...(card?.results || [])].sort((a, b) => (a.subject?.name || "").localeCompare(b.subject?.name || ""));
  const rubrics = card?.rubrics || [];
  const mean = results.length ? card?.overallMean ?? student.mean : null;

  // each column: heading and cell
  const columns = [
    ["Subject", (r) => {
      const papers = show("showPapers") && r.paperScores?.length
        ? `<div style="${small}">${esc(r.paperScores.map((p) => `${p.name}: ${p.state === "entered" ? `${p.score}/${p.maxScore}` : p.state}`).join(" · "))}</div>` : "";
      const note = show("showComments") && r.teacherComment ? `<div style="${small}">${esc(r.teacherComment)}</div>` : "";
      return `<b>${esc(r.subject?.name)}</b>${papers}${note}`;
    }],
    ...comps.map((c) => [`${c.name} (${c.weight}%)`, (r) => {
      const s = r.scores?.find((x) => String(x.componentId) === String(c._id));
      return s ? esc(`${s.score}/${s.maxScore}`) : "—";
    }]),
    ["Total", (r) => `${r1(r.totalPercentage)}%`],
    show("showClassAverage") && ["Class avg", (r) => esc(subjectMeans[String(r.subject?._id)] ?? "—")],
    ["Grade", (r) => `<b>${esc(r.grade || "—")}</b>`],
    official && [`${official.authority} grade`, (r) => esc(official.subjects[String(r.subject?._id)] || "—")],
    show("showPositions") && ["Pos.", (r) => r.classPosition || "—"],
  ].filter(Boolean);

  const table = results.length ? `<table style="width:100%;border-collapse:collapse">
    <tr style="background:#f1f5f9">${columns.map(([h]) => `<th style="${th}">${esc(h)}</th>`).join("")}</tr>
    ${results.map((r) => `<tr>${columns.map(([, cell]) => `<td style="${td}">${cell(r)}</td>`).join("")}</tr>`).join("")}
  </table>` : "";

  const competencies = rubrics.map((x) => `<div style="margin-top:10px"><b style="font-size:12px">${esc(x.subject?.name)}</b>
    <table style="width:100%;border-collapse:collapse">${x.ratings.map((y) =>
      `<tr><td style="${td}">${esc(y.criterion)}</td><td style="${td};width:45%">${esc(y.code)} · ${esc(y.label)}</td></tr>`).join("")}</table>
    <div style="${small}">${esc(x.comment)}</div></div>`).join("");

  const kpis = [
    mean != null && ["Overall mean", `${mean}%`],
    results.length && ["Grade", overall.grade ?? student.grade ?? "—"],
    show("showPositions") && overall.rank && ["Class position", `${overall.rank} of ${overall.of}`],
    show("showPositions") && overall.stream && overall.streamRank && ["Stream position", `${overall.streamRank} of ${overall.streamSize}`],
    show("showPoints") && overall.points != null && ["Points", overall.points],
  ].filter(Boolean);

  return `<div class="pg">
    <div style="display:flex;justify-content:space-between;border-bottom:2px solid ${color};padding-bottom:10px;margin-bottom:12px">
      <div style="display:flex;gap:10px">${layout.logo ? `<img src="${esc(layout.logo)}" style="height:52px">` : ""}
        <div><div style="font-size:18px;font-weight:700">${esc(school?.name)}</div>
        <div style="font-size:10px;color:#64748b">${esc([school?.motto, school?.address, school?.phone].filter(Boolean).join(" · "))}</div></div></div>
      <div style="text-align:right"><div style="font-size:15px;font-weight:700;color:${color}">${esc(layout.title || "STUDENT REPORT CARD")}</div>
        <div style="font-size:11px;color:#64748b">${esc(exam.name)}<br>${esc(exam.academicYear)} · ${esc(exam.term)}</div></div>
    </div>
    ${exam.status === "approved" ? "" : `<div style="color:#b91c1c;font-size:10px;font-weight:700">PROVISIONAL — not yet approved.</div>`}
    <p style="font-size:12px"><b>${esc(student.name)}</b> · Adm ${esc(student.admissionNumber)} ${esc(student.className)} ${esc(overall.stream)} · Printed ${fmtDate(new Date())}</p>
    <table style="width:100%;border-collapse:collapse;margin-bottom:12px"><tr>${kpis.map(([label, value]) =>
      `<td style="padding:8px;border:1px solid #e2e8f0"><div style="${small}">${label}</div><b>${esc(value)}</b></td>`).join("")}</tr></table>
    ${table}${competencies}
    <div style="margin-top:12px;border:1px solid #e2e8f0;padding:8px 10px">
      <div style="${small}">Class teacher's remarks</div><div style="font-size:11px;min-height:28px">${esc(remark)}</div></div>
    <div style="display:flex;gap:24px;margin-top:30px;font-size:10px;color:#64748b">${(layout.signatures || ["Class teacher", "Principal", "Date"])
      .map((label) => `<div style="flex:1;border-top:1px solid #94a3b8;padding-top:4px">${esc(label)}</div>`).join("")}</div>
    <p style="margin-top:12px;font-size:9px;color:#94a3b8">${esc(layout.footer)}${official ? ` Official grades: ${esc(official.name)} (${esc(official.source)}).` : ""}</p>
  </div>`;
}
