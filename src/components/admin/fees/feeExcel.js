// src/components/admin/fees/feeExcel.js — all Excel reading/writing for fees
import { todayISO } from "./shared";

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const pick = (r, ...names) => {
  for (const n of names) if (r[n] !== undefined && r[n] !== "") return r[n];
  return "";
};
const yes = (v) => /^(y|yes|true|1)$/i.test(String(v).trim());

// first sheet -> array of rows with normalised header keys ("Adm No" -> "admno")
export async function readSheet(file) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
  return raw.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [norm(k), v])));
}

async function download(sheets, filename) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  Object.entries(sheets).forEach(([name, aoa]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name));
  XLSX.writeFile(wb, filename);
}

const FREQ_LABEL = { term: "Per term", month: "Monthly", year: "Once a year" };
const compText = (c) => (c || []).map((x) => `${x.name}:${x.amount}`).join("; ");

/* ------------------------------ fees ------------------------------ */

export async function exportFees(structures, termNames) {
  const head = ["Name", "Code", "Type", "Default", "Optional", "Add to fees", "Charged", "Academic Year", "Classes", ...termNames, "Amount", "Bill Term", "Breakdown", "Annual total", "Status", "Billed", "Collected"];
  const rows = structures.map((f) => [
    f.name, f.code, f.category === "extra" ? "Extra" : "Normal", f.isDefault ? "Yes" : "No", f.optional ? "Yes" : "No",
    f.category === "extra" ? (f.addToFees ? "Yes" : "No") : "",
    FREQ_LABEL[f.frequency], f.academicYear, f.classNames.length ? f.classNames.join(", ") : "All",
    ...termNames.map((t) => f.termAmounts.find((x) => x.termName === t)?.amount ?? ""),
    f.frequency === "term" ? "" : f.amount, f.billTerm, compText(f.components), f.yearTotal,
    f.status === "active" ? "Active" : "Disabled", f.billed, f.collected,
  ]);
  const breakdown = [["Fee", "Component", "Amount"], ...structures.flatMap((f) => f.components.map((c) => [f.name, c.name, c.amount]))];
  await download({ Fees: [head, ...rows], Breakdown: breakdown }, `fee-structure-${todayISO()}.xlsx`);
}

export async function feeTemplate(termNames) {
  const head = ["Name", "Code", "Type", "Default", "Optional", "Add to fees", "Charged", "Academic Year", "Classes", ...termNames, "Amount", "Bill Term", "Breakdown"];
  const pad = (a) => termNames.map((_, i) => a[i] ?? "");
  await download(
    {
      Fees: [
        head,
        ["School fees", "SCH", "Normal", "Yes", "No", "", "Per term", "", "All", ...pad([21000, 12000, 7000]), "", "", "Tuition:30000; PE:2000; Meals:8000"],
        ["Remedial", "REM", "Extra", "Yes", "Yes", "No", "Per term", "", "Grade 8, Form 4", ...pad([1500, 1500, 1500]), "", "", ""],
        ["Tour", "TOUR", "Extra", "No", "Yes", "No", "Once a year", String(new Date().getFullYear()), "All", ...pad([]), 3500, "Term 2", ""],
      ],
      Help: [
        ["Type: Normal or Extra · Default: Yes = keeps billing every year · Optional (extras only): Yes = only students who opt in"],
        ["Add to fees (extras only): No = separate balance · Yes = joins the fee balance"],
        ["Charged: Per term, Monthly or Once a year · Classes: All, or class names separated by commas"],
        ["Per term: fill the term columns · Monthly / Once a year: fill Amount (Once a year can also set Bill Term)"],
        ["Breakdown (optional): Name:Amount; Name:Amount — must add up to the fee total. Academic Year is only needed when Default = No."],
      ],
    },
    "fees-import-template.xlsx"
  );
}

export async function parseFeeFile(file, termNames) {
  const rows = await readSheet(file);
  return rows
    .filter((r) => pick(r, "name"))
    .map((r) => {
      const charged = String(pick(r, "charged", "frequency")).toLowerCase();
      const cls = String(pick(r, "classes", "class")).trim();
      const def = pick(r, "default", "isdefault");
      return {
        name: String(r.name).trim(),
        code: String(pick(r, "code")).trim(),
        category: /extra/i.test(String(pick(r, "type", "category"))) ? "extra" : "core",
        isDefault: def === "" ? true : yes(def),
        optional: yes(pick(r, "optional")),
        addToFees: yes(pick(r, "addtofees")),
        frequency: /month/.test(charged) ? "month" : /(year|once)/.test(charged) ? "year" : "term",
        academicYear: String(pick(r, "academicyear", "year")).trim(),
        classes: !cls || /^all/i.test(cls) ? [] : cls.split(/[,;]/).map((x) => x.trim()).filter(Boolean),
        termAmounts: termNames.map((t) => ({ termName: t, amount: Number(r[norm(t)]) || 0 })).filter((a) => a.amount > 0),
        amount: Number(pick(r, "amount", "monthlyamount")) || 0,
        billTerm: String(pick(r, "billterm")).trim(),
        components: String(pick(r, "breakdown", "components"))
          .split(";")
          .map((x) => x.split(":"))
          .filter((p) => p[0]?.trim() && Number(p[1]) > 0)
          .map((p) => ({ name: p[0].trim(), amount: Number(p[1]) })),
        start: String(pick(r, "start")).trim() || "next",
      };
    });
}

/* ----------------------- student exclusions / opt-ins ----------------------- */

export const overridesTemplate = () =>
  download(
    {
      Overrides: [
        ["Adm No", "Fee", "Action", "Reason"],
        ["ADM-2026-001", "Remedial", "include", ""],
        ["ADM-2026-002", "School fees", "exclude", "Staff child — approved by principal"],
        ["ADM-2026-003", "Remedial", "clear", ""],
      ],
      Help: [["Action: include (opt in to an optional fee) · exclude (not charged a normal fee, reason required) · clear (back to normal)"]],
    },
    "fee-exceptions-template.xlsx"
  );

export async function parseOverridesFile(file) {
  return (await readSheet(file)).filter((r) => pick(r, "admno", "adm", "admissionnumber")).map((r) => ({
    admissionNumber: String(pick(r, "admno", "adm", "admissionnumber")).trim(),
    fee: String(pick(r, "fee")).trim(),
    action: String(pick(r, "action")).trim(),
    reason: String(pick(r, "reason")).trim(),
  }));
}

/* ----------------------------- opening balances ----------------------------- */

export const arrearsTemplate = () =>
  download(
    {
      Balances: [
        ["Adm No", "Billed", "Paid", "Balance", "Academic Year", "Term", "Note"],
        ["ADM-2026-001", 40000, 28000, 12000, "", "", "Balance brought forward"],
        ["ADM-2026-002", "", "", 4500, "2025", "Term 3", ""],
      ],
      Help: [
        ["Billed and Paid show what happened before the system. Fill both or neither. Balance = Billed minus Paid."],
        ["Only the balance is owed. Earlier payments do not count as new collections."],
        ["Academic Year and Term are optional: blank means the term before the current one. One record per student per term."],
      ],
    },
    "opening-balances-template.xlsx"
  );

export async function parseArrearsFile(file) {
  return (await readSheet(file)).filter((r) => pick(r, "admno", "adm", "admissionnumber")).map((r) => ({
    admissionNumber: String(pick(r, "admno", "adm", "admissionnumber")).trim(),
    billed: pick(r, "billed"),
    paid: pick(r, "paid"),
    balance: pick(r, "balance", "amount"),
    academicYear: String(pick(r, "academicyear", "year")).trim(),
    term: String(pick(r, "term")).trim(),
    note: String(pick(r, "note")).trim(),
  }));
}
