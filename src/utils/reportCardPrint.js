// Builds one printable report card. The same HTML is used for preview and print.
import { fmtDate } from "./printDoc.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const r1 = (n) => Math.round(n * 10) / 10;

// only for exams without a grading policy
const SCALES = {
  percentage: "A 80–100 · B 70–79 · C 60–69 · D 50–59 · E below 50",
  cbc: "EE 80–100 · ME 60–79 · AE 40–59 · BE below 40",
};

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

const paperText = (p) =>
  p.state === "entered" ? `${p.name}: ${p.score}/${p.maxScore}` : `${p.name}: ${p.state}`;

export function reportCardHTML({ school, exam, student, card, subjectMeans = {}, remark = "", gradingSystem }) {
  const comps = exam.components || [];
  const results = [...(card?.results || [])].sort((a, b) => (a.subject?.name || "").localeCompare(b.subject?.name || ""));
  // the backend's figures are authoritative
  const overall = card?.overall || {};
  const mean = card?.overallMean ?? student.mean;
  const grade = overall.grade ?? student.grade ?? "—";
  const position = overall.rank ? `${overall.rank} of ${overall.of}` : "Not ranked";
  const streamPosition = overall.stream && overall.streamRank ? `${overall.streamRank} of ${overall.streamSize}` : null;

  const policy = card?.exam?.gradings?.find((g) => g.class === String(results[0]?.class) && !g.subject);
  const scale = policy
    ? [...policy.bands].sort((a, b) => b.min - a.min)
        .map((b) => `${b.grade} from ${b.min}%${b.descriptor ? ` (${b.descriptor})` : ""}`).join(" · ")
    : SCALES[gradingSystem === "cbc" ? "cbc" : "percentage"];

  const compCell = (r, c) => {
    const s = (r.scores || []).find((x) => String(x.componentId) === String(c._id));
    if (!s) return "—";
    return s.maxScore === 100 ? String(s.score) : `${s.score}/${s.maxScore}`;
  };

  const rows = results.map((r) => {
    const papers = r.paperScores?.length ? `<div style="${small}">${esc(r.paperScores.map(paperText).join(" · "))}</div>` : "";
    const comment = r.teacherComment ? `<div style="${small};font-style:italic">${esc(r.teacherComment)}</div>` : "";
    return `<tr>
      <td style="${td}"><b>${esc(r.subject?.name || "—")}</b>${papers}${comment}</td>
      ${comps.map((c) => `<td style="${td}">${compCell(r, c)}</td>`).join("")}
      <td style="${td};font-weight:700">${r1(r.totalPercentage)}%</td>
      <td style="${td}">${subjectMeans[String(r.subject?._id)] ?? "—"}</td>
      <td style="${td};font-weight:700">${esc(r.grade || "—")}</td>
      <td style="${td}">${r.classPosition || "—"}</td>
    </tr>`;
  }).join("");

  const kpi = (label, value) =>
    `<td style="padding:8px 10px;border:1px solid #e2e8f0"><div style="font-size:9px;text-transform:uppercase;color:#64748b">${label}</div><div style="font-size:15px;font-weight:700">${esc(value)}</div></td>`;
  const sign = (label) => `<div style="flex:1;border-top:1px solid #94a3b8;padding-top:4px">${label}</div>`;

  return `<div class="pg">
    <div style="display:flex;justify-content:space-between;border-bottom:2px solid #f97316;padding-bottom:10px;margin-bottom:12px">
      <div><div style="font-size:18px;font-weight:700">${esc(school?.name)}</div>
        <div style="font-size:10px;color:#64748b">${school?.motto ? `${esc(school.motto)}<br>` : ""}${esc([school?.address, school?.phone].filter(Boolean).join(" · "))}</div></div>
      <div style="text-align:right"><div style="font-size:15px;font-weight:700;color:#ea580c">STUDENT REPORT CARD</div>
        <div style="font-size:11px;color:#64748b">${esc(exam.name)}<br>${esc(exam.academicYear)} · ${esc(exam.term)}</div></div>
    </div>
    ${exam.status === "approved" ? "" : `<div style="background:#fef2f2;color:#b91c1c;padding:5px 10px;font-size:10px;font-weight:700;margin-bottom:10px">PROVISIONAL — not yet approved.</div>`}
    <p style="font-size:12px"><b>${esc(student.name)}</b> · Adm ${esc(student.admissionNumber)} · ${esc(student.className)} ${esc(overall.stream)} · Printed ${fmtDate(new Date())}</p>
    <table style="width:100%;border-collapse:collapse;margin-bottom:12px"><tr>
      ${kpi("Overall mean", mean === undefined || mean === null ? "—" : `${mean}%`)}${kpi("Grade", grade)}${kpi("Class position", position)}
      ${streamPosition ? kpi("Stream position", streamPosition) : ""}${overall.points != null ? kpi("Points", overall.points) : ""}${kpi("Subjects", results.length)}
    </tr></table>
    <table style="width:100%;border-collapse:collapse">
      <tr style="background:#f1f5f9">
        <th style="${th}">Subject</th>${comps.map((c) => `<th style="${th}">${esc(c.name)} (${c.weight}%)</th>`).join("")}
        <th style="${th}">Total</th><th style="${th}">Class avg</th><th style="${th}">Grade</th><th style="${th}">Pos.</th>
      </tr>
      ${rows || `<tr><td colspan="${comps.length + 5}" style="${td};text-align:center">No marks recorded</td></tr>`}
    </table>
    <div style="margin-top:12px;border:1px solid #e2e8f0;padding:8px 10px">
      <div style="font-size:9px;text-transform:uppercase;color:#64748b;font-weight:700">Class teacher's remarks</div>
      <div style="font-size:11px;min-height:28px">${esc(remark)}</div>
    </div>
    <div style="display:flex;gap:24px;margin-top:30px;font-size:10px;color:#64748b">${sign("Class teacher")}${sign("Principal")}${sign("Date")}</div>
    <p style="margin-top:12px;font-size:9px;color:#94a3b8">General grading: ${esc(scale)}. Some subjects may have their own scale.</p>
  </div>`;
}
