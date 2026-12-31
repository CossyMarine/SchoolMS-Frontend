// src/components/admin/fees/StudentsView.jsx — three totals, search, one Filter, one More menu
import { useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { printHTML, statementHTML, receiptHTML } from "../../../utils/printDoc";
import { card, btn, btnO, inp, lbl, kes, errMsg, localISO, todayISO, dateOnly, withBalances, Stat } from "./shared";
import { parseArrearsFile, arrearsTemplate } from "./feeExcel";

const PER = 25;
const MAX_STATEMENTS = 100;
const BLANK = { q: "", classId: "", status: "", level: "", stream: "", sp: "", sort: "adm" };

const STATUS = {
  "": ["All students", () => true],
  owing: ["Owing now", (s) => s.dueNow > 0],
  arrears: ["Has arrears", (s) => s.arrears > 0],
  partial: ["Part-paid", (s) => s.paid > 0 && s.balance > 0],
  none: ["Nothing paid", (s) => s.billed > 0 && s.paid === 0],
  cleared: ["Year cleared", (s) => s.billed > 0 && s.balance <= 0],
  noinv: ["Not billed", (s) => s.billed === 0],
};
const SORTS = {
  adm: ["Admission no", (a, b) => a.admissionNumber.localeCompare(b.admissionNumber)],
  name: ["Name", (a, b) => a.name.localeCompare(b.name)],
  due: ["Due now, highest first", (a, b) => b.dueNow - a.dueNow],
  arr: ["Arrears, highest first", (a, b) => b.arrears - a.arrears],
};

// school fee money only: the part of each payment that went to separate extras is left out
function feePayments({ invoices, payments }) {
  const extraLines = new Set(
    invoices.flatMap((i) => i.lineItems.filter((li) => li.separate).map((li) => li._id))
  );
  return payments
    .map((p) => ({
      receiptNumber: p.receiptNumber,
      date: p.paymentDate,
      method: p.method,
      reference: p.reference || "",
      status: p.status,
      amount: p.allocations.filter((a) => !extraLines.has(a.lineItemId)).reduce((t, a) => t + a.amount, 0),
    }))
    .filter((p) => p.amount > 0);
}

export default function StudentsView({ students, sponsors, classes, school, loading, open, onChanged }) {
  const [f, setF] = useState(BLANK);
  const [page, setPage] = useState(1);
  const [panel, setPanel] = useState(""); // "", "filter" or "more"
  const [busy, setBusy] = useState("");
  const payFile = useRef(null);
  const arrFile = useRef(null);

  const patch = (p) => { setF((x) => ({ ...x, ...p })); setPage(1); };
  const toggle = (name) => setPanel((p) => (p === name ? "" : name));
  const streams = useMemo(() => [...new Set(students.map((s) => s.stream).filter(Boolean))].sort(), [students]);

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return students
      .filter((s) => {
        if (q && !s.name.toLowerCase().includes(q) && !s.admissionNumber.toLowerCase().includes(q)) return false;
        if (f.classId && s.classId !== f.classId) return false;
        if (f.level && s.level !== f.level) return false;
        if (f.stream && s.stream !== f.stream) return false;
        if (f.sp === "yes" && !s.sponsor) return false;
        if (f.sp === "no" && s.sponsor) return false;
        if (f.sp && f.sp !== "yes" && f.sp !== "no" && s.sponsor?.id !== f.sp) return false;
        return STATUS[f.status][1](s);
      })
      .sort(SORTS[f.sort][1]);
  }, [students, f]);

  const filterCount = ["classId", "status", "level", "stream", "sp"].filter((k) => f[k]).length;
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const pg = Math.min(page, pages);
  const shown = rows.slice((pg - 1) * PER, pg * PER);
  const total = (key) => rows.reduce((a, s) => a + (s[key] || 0), 0);

  const fetchSlim = async () =>
    (await API.get("/fees/payments", { params: { slim: 1, limit: 10000 }, timeout: 60000 })).data.payments;

  const withBusy = async (name, fail, work) => {
    setPanel("");
    setBusy(name);
    try {
      await work();
    } catch (err) {
      toast.error(errMsg(err, fail));
    } finally {
      setBusy("");
    }
  };

  const bulkStatements = () => withBusy("Preparing…", "Failed to prepare statements", async () => {
    if (!rows.length) return toast.info("No students to print");
    if (rows.length > MAX_STATEMENTS) {
      return toast.info(`Filter to ${MAX_STATEMENTS} students or fewer first, for example one class`);
    }
    const Y = new Date().getFullYear();
    const [from, to] = [`${Y}-01-01`, `${Y}-12-31`];
    const docs = [];
    for (let i = 0; i < rows.length; i += 5) {
      const batch = await Promise.all(rows.slice(i, i + 5).map(async (s) => {
        const { data } = await API.get(`/fees/student/${s.id}`);
        const all = feePayments(data);
        const paidEver = all.reduce((t, p) => t + p.amount, 0);
        // count back from today's balance, so older payments are never subtracted twice
        const lines = withBalances(s.balance + paidEver, all)
          .filter((p) => dateOnly(p.date) >= from && dateOnly(p.date) <= to);
        return statementHTML({ school, s, from, to, rows: lines });
      }));
      docs.push(...batch);
    }
    printHTML(docs.join(""));
  });

  const bulkReceipts = () => withBusy("Preparing…", "Failed to prepare receipts", async () => {
    const all = await fetchSlim();
    const docs = [];
    rows.forEach((s) => {
      const last = all.find((p) => p.student === s.id && p.status !== "reversed");
      if (!last) return;
      docs.push(receiptHTML({
        school,
        p: { ...last, sponsor: last.sponsorId ? s.sponsor?.name || "Sponsor" : null, recordedBy: "", student: { admissionNumber: s.admissionNumber, name: s.name, className: s.className } },
        balanceLabel: "School fees balance today",
        balance: s.balance,
      }));
    });
    if (!docs.length) return toast.info("No payments to print");
    printHTML(docs.join(""));
  });

  const payTemplate = async () => {
    setPanel("");
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ["Adm No", "Amount", "Date", "Method", "Reference", "Sponsor"],
      ["ADM-2026-001", 5000, todayISO(), "M-Pesa", "QWE123ABC", ""],
      ["ADM-2026-002", 15000, todayISO(), "Sponsor", "EFT-5521", "County Bursary Fund"],
    ]), "Payments");
    XLSX.writeFile(wb, "payments-import-template.xlsx");
  };

  const importPayments = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    withBusy("Importing…", "Import failed", async () => {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
      const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
      const rowsOut = data.map((r) => {
        const g = (...keys) => {
          for (const k in r) if (keys.includes(k.toLowerCase().replace(/[^a-z]/g, ""))) return r[k];
          return "";
        };
        let d = g("date");
        d = d instanceof Date ? localISO(d) : /^\d{4}-\d{2}-\d{2}/.test(String(d)) ? String(d).slice(0, 10) : "";
        return {
          admissionNumber: String(g("admno", "adm", "admission", "admissionnumber")).trim(),
          amount: Number(g("amount")), date: d, method: String(g("method")).trim(),
          reference: String(g("reference", "ref")).trim(), sponsor: String(g("sponsor")).trim(),
        };
      });
      const send = (preview) => API.post("/fees/payments/import", { rows: rowsOut, preview }, { timeout: 180000 });
      const { data: check } = await send(true);
      if (!check.imported) return open({ type: "importResult", result: check });
      const ok = window.confirm(
        `Import ${check.imported} payments totalling ${kes(check.total)}?` +
        (check.errors.length ? `\n${check.errors.length} rows will be skipped:\n${check.errors.slice(0, 5).join("\n")}` : "")
      );
      if (!ok) return;
      const res = await send(false);
      open({ type: "importResult", result: res.data });
      onChanged();
    });
  };

  const importArrears = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    withBusy("Importing…", "Import failed", async () => {
      const rowsOut = await parseArrearsFile(file);
      if (!rowsOut.length) return toast.info("No rows found in that file");
      if (!window.confirm(`Import opening balances for ${rowsOut.length} rows?`)) return;
      const res = await API.post("/fees/opening-balances/import", { rows: rowsOut }, { timeout: 180000 });
      open({ type: "importResult", result: res.data });
      onChanged();
    });
  };

  const remind = () => {
    setPanel("");
    const ids = rows.filter((s) => s.parentDue > 0).map((s) => s.id);
    ids.length ? open({ type: "remind", ids }) : toast.info("No parents with a balance due");
  };

  const menu = [
    [`Remind parents (${rows.filter((s) => s.parentDue > 0).length})`, remind],
    ["Print statements", bulkStatements],
    ["Print last receipts", bulkReceipts],
    ["Import payments", () => { setPanel(""); payFile.current?.click(); }],
    ["Payments template", payTemplate],
    ["Import opening balances", () => { setPanel(""); arrFile.current?.click(); }],
    ["Opening balances template", () => { setPanel(""); arrearsTemplate(); }],
  ];

  const Pick = ({ label, k, options }) => (
    <label className={lbl}>{label}
      <select value={f[k]} onChange={(e) => patch({ [k]: e.target.value })} className={`${inp} mt-1`}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Due now" value={kes(total("dueNow"))} red={total("dueNow") > 0} />
        <Stat label="Rest of year" value={kes(total("restOfYear"))} />
        <Stat label="Collected" value={kes(total("paid"))} />
      </div>

      <div className="flex gap-2 print:hidden">
        <input value={f.q} onChange={(e) => patch({ q: e.target.value })} placeholder="Search name or admission no"
          className={`${inp} flex-1 min-w-0 py-2.5`} />
        <button onClick={() => toggle("filter")} className={panel === "filter" || filterCount ? btnO : btn}>
          <i className="fa-solid fa-sliders mr-1" />Filter{filterCount ? ` (${filterCount})` : ""}
        </button>
        <div className="relative">
          <button onClick={() => toggle("more")} disabled={!!busy} className={`${btn} h-full`}>
            {busy || <i className="fa-solid fa-ellipsis" aria-label="More actions" />}
          </button>
          {panel === "more" && (
            <div className="absolute right-0 z-20 mt-1 w-56 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
              {menu.map(([text, action]) => (
                <button key={text.split(" (")[0]} onClick={action} className="w-full text-left px-3 py-2.5 hover:bg-slate-50">{text}</button>
              ))}
            </div>
          )}
        </div>
        <input ref={payFile} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={importPayments} />
        <input ref={arrFile} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={importArrears} />
      </div>

      {panel === "filter" && (
        <div className={`${card} p-3 grid grid-cols-2 md:grid-cols-3 gap-3 print:hidden`}>
          {Pick({ label: "Class", k: "classId", options: [["", "All classes"], ...classes.map((c) => [c._id, c.name])] })}
          {Pick({ label: "Status", k: "status", options: Object.entries(STATUS).map(([k, [text]]) => [k, text]) })}
          {Pick({ label: "Level", k: "level", options: [["", "All levels"], ["primary", "Primary"], ["jss", "JSS"], ["secondary", "Secondary"]] })}
          {Pick({ label: "Stream", k: "stream", options: [["", "All streams"], ...streams.map((s) => [s, s])] })}
          {Pick({ label: "Sponsorship", k: "sp", options: [["", "All"], ["yes", "Sponsored"], ["no", "Not sponsored"], ...sponsors.map((z) => [z.id, z.name])] })}
          {Pick({ label: "Sort by", k: "sort", options: Object.entries(SORTS).map(([k, [text]]) => [k, text]) })}
          <button onClick={() => { setF(BLANK); setPage(1); setPanel(""); }} className={`${btn} col-span-full`}>Clear filters</button>
        </div>
      )}

      <div className={`${card} divide-y divide-slate-100 text-xs`}>
        {loading ? (
          <p className="p-6 text-center text-slate-400">Loading…</p>
        ) : !shown.length ? (
          <p className="p-6 text-center text-slate-400">No students match</p>
        ) : (
          shown.map((s) => (
            <div key={s.id} className="flex items-center gap-2 px-3 py-2.5 hover:bg-slate-50">
              <button onClick={() => open({ type: "statement", studentId: s.id })} className="flex-1 min-w-0 flex items-center gap-3 text-left">
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-sm truncate">{s.name}</span>
                  <span className="block text-slate-500 truncate">
                    {s.className}{s.stream ? ` ${s.stream}` : ""} · {s.admissionNumber}
                    {s.sponsor ? ` · ${s.sponsor.name}` : ""}
                  </span>
                </span>
                <span className="text-right shrink-0">
                  <span className={`block font-bold ${s.dueNow > 0 ? "text-red-600" : s.billed ? "text-emerald-600" : "text-slate-400"}`}>
                    {s.dueNow > 0 ? `${kes(s.dueNow)} due` : s.billed ? "Nothing due" : "Not billed"}
                  </span>
                  {s.restOfYear > 0 && <span className="block text-slate-500">{kes(s.restOfYear)} later</span>}
                  {s.extrasDue > 0 && <span className="block text-amber-600">{kes(s.extrasDue)} extras</span>}
                </span>
              </button>
              <button onClick={() => open({ type: "assign", studentId: s.id })} title="Sponsorship" aria-label={`Sponsorship for ${s.name}`}
                className="text-slate-400 hover:text-slate-700 px-1.5 print:hidden">
                <i className="fa-solid fa-handshake" />
              </button>
              <button onClick={() => open({ type: "pay", studentId: s.id })} className={`${btnO} print:hidden`}>Pay</button>
            </div>
          ))
        )}
        <div className="flex justify-between items-center px-3 py-3 print:hidden">
          <span className="text-slate-500">{rows.length} students</span>
          <div className="flex items-center gap-2">
            <button className={btn} disabled={pg <= 1} onClick={() => setPage(pg - 1)}>Prev</button>
            <span>{pg} / {pages}</span>
            <button className={btn} disabled={pg >= pages} onClick={() => setPage(pg + 1)}>Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}
