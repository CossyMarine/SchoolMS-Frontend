// Builds one printable student report card as an HTML string. The same string is
// used for the on-screen preview and for printing, so what you see is what prints.
import { fmtDate } from "./printDoc.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const r1 = (n) => Math.round(n * 10) / 10;

// Used only by exams without a grading policy; mirrors utils/grading.js in the backend
const SCALES = {
  percentage: "A 80–100 · B 70–79 · C 60–69 · D 50–59 · E below 50",
  cbc: "EE 80–100 (Exceeding) · ME 60–79 (Meeting) · AE 40–59 (Approaching) · BE below 40 (Below)",
};

// Suggested class-teacher remark, based on the overall mean. Editable before printing.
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
  p.state === "entered"
    ? `${p.name}: ${p.score}/${p.maxScore} (${Math.round((p.score / p.maxScore) * 100)}%)`
    : `${p.name}: ${p.state}`;

/**
 * school        { name, motto, address, phone }
 * exam          { name, academicYear, term, status, components: [{_id, name, weight}] }
 * student       { name, admissionNumber, className, rank, size, mean, grade }
 * card          response of GET /exams/:examId/student/:studentId  ({ exam, results })
 * subjectMeans  { [subjectId]: classMean }
 */
export function reportCardHTML({ school, exam, student, card, subjectMeans = {}, remark = "", gradingSystem }) {
  const comps = exam.components || [];
  const approved = exam.status === "approved";
  const results = [...(card?.results || [])].sort((a, b) => (a.subject?.name || "").localeCompare(b.subject?.name || ""));

  // the policy frozen on the exam for this student's class
  const policy = card?.exam?.gradings?.find((g) => g.class === String(results[0]?.class));
  const bands = policy ? [...policy.bands].sort((a, b) => b.min - a.min) : null;
  const grade = bands ? bands.find((b) => student.mean >= b.min)?.grade : student.grade;
  const scale = bands
    ? bands.map((b) => `${b.grade} from ${b.min}%${b.descriptor ? ` (${b.descriptor})` : ""}`).join(" · ")
    : SCALES[gradingSystem === "cbc" ? "cbc" : "percentage"];

  const compCell = (r, c) => {
    const s = (r.scores || []).find((x) => String(x.componentId) === String(c._id));
    if (!s) return "—";
    return s.maxScore === 100 ? String(s.score) : `${s.score}/${s.maxScore}`;
  };

  const vsAvg = (r) => {
    const avg = subjectMeans[String(r.subject?._id)];
    if (avg === undefined || avg === null) return "—";
    const d = r1(r.totalPercentage - avg);
    return `<span style="color:${d >= 0 ? "#16a34a" : "#dc2626"};font-weight:600">${d > 0 ? "+" : ""}${d}</span>`;
  };

  const rows = results
    .map((r) => {
      const papers = r.paperScores?.length ? `<div style="${small}">${esc(r.paperScores.map(paperText).join(" · "))}</div>` : "";
      const comment = r.teacherComment ? `<div style="${small};font-style:italic">${esc(r.teacherComment)}</div>` : "";
      return `<tr>
        <td style="${td}"><b>${esc(r.subject?.name || "—")}</b>${papers}${comment}</td>
        ${comps.map((c) => `<td style="${td}">${compCell(r, c)}</td>`).join("")}
        <td style="${td};font-weight:700">${r1(r.totalPercentage)}%</td>
        <td style="${td}">${subjectMeans[String(r.subject?._id)] ?? "—"}</td>
        <td style="${td}">${vsAvg(r)}</td>
        <td style="${td};font-weight:700">${esc(r.grade || "—")}</td>
        <td style="${td}">${r.classPosition || "—"}</td>
      </tr>`;
    })
    .join("");

  const kpi = (label, value) =>
    `<td style="padding:8px 10px;border:1px solid #e2e8f0;border-radius:6px;width:25%"><div style="font-size:9px;text-transform:uppercase;color:#64748b">${label}</div><div style="font-size:15px;font-weight:700;margin-top:2px">${value}</div></td>`;

  const sign = (label) =>
    `<div style="flex:1;border-top:1px solid #94a3b8;padding-top:4px">${label}</div>`;

  return `<div class="pg">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #f97316;padding-bottom:10px;margin-bottom:12px">
      <div style="display:flex;gap:10px;align-items:center">
        <div style="width:36px;height:36px;border-radius:8px;background:#f97316;color:#fff;font-weight:700;font-size:18px;display:flex;align-items:center;justify-content:center">${esc((school?.name || "S").charAt(0))}</div>
        <div><div style="font-size:18px;font-weight:700">${esc(school?.name)}</div>
        <div style="font-size:10px;color:#64748b">${school?.motto ? `${esc(school.motto)}<br>` : ""}${esc([school?.address, school?.phone].filter(Boolean).join(" · "))}</div></div>
      </div>
      <div style="text-align:right"><div style="font-size:15px;font-weight:700;color:#ea580c">STUDENT REPORT CARD</div>
      <div style="font-size:11px;color:#64748b">${esc(exam.name)}<br>${esc(exam.academicYear)} · ${esc(exam.term)}</div></div>
    </div>
    ${approved ? "" : `<div style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;border-radius:6px;padding:5px 10px;font-size:10px;font-weight:700;margin-bottom:10px">PROVISIONAL — these results have not been approved yet and may change.</div>`}
    <table style="width:100%;font-size:12px;margin-bottom:10px"><tr>
      <td style="padding:3px 0;color:#64748b;width:16%">Student</td><td style="font-weight:700;width:34%">${esc(student.name)}</td>
      <td style="padding:3px 0;color:#64748b;width:16%">Adm no</td><td style="font-weight:700">${esc(student.admissionNumber)}</td></tr><tr>
      <td style="padding:3px 0;color:#64748b">Class</td><td style="font-weight:700">${esc(student.className)}</td>
      <td style="padding:3px 0;color:#64748b">Printed</td><td style="font-weight:700">${fmtDate(new Date())}</td></tr></table>
    <table style="width:100%;border-collapse:separate;border-spacing:6px 0;margin:0 -6px 12px"><tr>
      ${kpi("Overall mean", `${student.mean}%`)}${kpi("Grade", esc(grade))}${kpi("Class position", `${student.rank} <span style="font-size:11px;color:#64748b;font-weight:400">of ${student.size}</span>`)}${kpi("Subjects", results.length)}
    </tr></table>
    <table style="width:100%;border-collapse:collapse">
      <tr style="background:#f1f5f9">
        <th style="${th}">Subject</th>${comps.map((c) => `<th style="${th}">${esc(c.name)} (${c.weight}%)</th>`).join("")}
        <th style="${th}">Total</th><th style="${th}">Class avg</th><th style="${th}">vs avg</th><th style="${th}">Grade</th><th style="${th}">Pos.</th>
      </tr>
      ${rows || `<tr><td colspan="${comps.length + 6}" style="${td};text-align:center;color:#94a3b8">No marks recorded</td></tr>`}
      <tr style="background:#f8fafc;font-weight:700">
        <td style="${td}" colspan="${comps.length + 1}">Overall mean</td><td style="${td}">${student.mean}%</td><td style="${td}"></td><td style="${td}"></td><td style="${td}">${esc(grade)}</td><td style="${td}">${student.rank}/${student.size}</td>
      </tr>
    </table>
    <div style="margin-top:12px;border:1px solid #e2e8f0;border-radius:6px;padding:8px 10px">
      <div style="font-size:9px;text-transform:uppercase;color:#64748b;font-weight:700;margin-bottom:3px">Class teacher's remarks</div>
      <div style="font-size:11px;min-height:28px">${esc(remark)}</div>
    </div>
    <div style="display:flex;gap:24px;margin-top:30px;font-size:10px;color:#64748b">${sign("Class teacher")}${sign("Principal")}${sign("Date")}</div>
    <p style="margin-top:12px;font-size:9px;color:#94a3b8">Grading: ${esc(scale)}</p>
  </div>`;
}
