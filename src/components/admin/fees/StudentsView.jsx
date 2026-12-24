// src/components/admin/fees/StudentsView.jsx — students, arrears, filters, bulk actions, imports
import { useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { printHTML, statementHTML, receiptHTML, fmtDate } from "../../../utils/printDoc";
import { card, btn, btnO, inp, lbl, kes, errMsg, localISO, todayISO, dateOnly, withBalances, Stat, Badge } from "./shared";
import { parseArrearsFile, arrearsTemplate } from "./feeExcel";

const PER = 25;
const BLANK = { q: "", classId: "", status: "", level: "", stream: "", sp: "", pmin: "", pmax: "", bmin: "", bmax: "", sort: "adm" };
const num = (v) => (v === "" ? null : Number(v));

const STATUS = [
  ["", "All"],
  ["owing", "Owing"],
  ["arrears", "Has arrears"],
  ["partial", "Part-paid"],
  ["none", "Nothing paid"],
  ["cleared", "Cleared"],
  ["noinv", "No invoice"],
];
const IS = {
  owing: (s) => s.balance > 0,
  arrears: (s) => s.arrears > 0,
  partial: (s) => s.paid > 0 && s.balance > 0,
  none: (s) => s.billed > 0 && s.paid === 0,
  cleared: (s) => s.billed > 0 && s.balance <= 0,
  noinv: (s) => s.billed === 0,
};
const SORTS = { adm: "Adm no", name: "Name", "bal-d": "Balance high → low", "bal-a": "Balance low → high", "arr-d": "Arrears high → low", "paid-d": "Paid high → low" };

export default function StudentsView({ students, sponsors, classes, school, loading, open, onChanged }) {
  const [f, setF] = useState(BLANK);
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState({});
  const [busy, setBusy] = useState("");
  const [panel, setPanel] = useState(false);
  const payFile = useRef(null);
  const arrFile = useRef(null);

  const patch = (p) => { setF((x) => ({ ...x, ...p })); setPage(1); };
  const set = (k) => (e) => patch({ [k]: e.target.value });

  const streams = useMemo(() => [...new Set(students.map((s) => s.stream).filter(Boolean))].sort(), [students]);

  // everything except the status chip, so chip counts react to the other filters
  const base = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const [pmin, pmax, bmin, bmax] = [num(f.pmin), num(f.pmax), num(f.bmin), num(f.bmax)];
    return students.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q) && !s.admissionNumber.toLowerCase().includes(q)) return false;
      if (f.level && s.level !== f.level) return false;
      if (f.classId && s.classId !== f.classId) return false;
      if (f.stream && s.stream !== f.stream) return false;
      if (f.sp === "yes" && !s.sponsor) return false;
      if (f.sp === "no" && s.sponsor) return false;
      if (f.sp && f.sp !== "yes" && f.sp !== "no" && s.sponsor?.id !== f.sp) return false;
      if (pmin !== null && s.paid < pmin) return false;
      if (pmax !== null && s.paid > pmax) return false;
      if (bmin !== null && s.balance < bmin) return false;
      if (bmax !== null && s.balance > bmax) return false;
      return true;
    });
  }, [students, f]);

  const counts = useMemo(() => Object.fromEntries(STATUS.map(([k]) => [k, k ? base.filter(IS[k]).length : base.length])), [base]);

  const rows = useMemo(() => {
    const list = f.status ? base.filter(IS[f.status]) : [...base];
    const by = {
      adm: (a, b) => a.admissionNumber.localeCompare(b.admissionNumber),
      name: (a, b) => a.name.localeCompare(b.name),
      "bal-d": (a, b) => b.balance - a.balance,
      "bal-a": (a, b) => a.balance - b.balance,
      "arr-d": (a, b) => b.arrears - a.arrears,
      "paid-d": (a, b) => b.paid - a.paid,
    }[f.sort];
    return list.sort(by);
  }, [base, f.status, f.sort]);

  // active filters shown as removable chips
  const className = (id) => classes.find((c) => c._id === id)?.name || "";
  const spName = (v) => (v === "yes" ? "Sponsored" : v === "no" ? "Not sponsored" : sponsors.find((z) => z.id === v)?.name || "");
  const active = [
    f.level && ["level", `Level: ${f.level.toUpperCase()}`],
    f.stream && ["stream", `Stream: ${f.stream}`],
    f.sp && ["sp", spName(f.sp)],
    (f.pmin || f.pmax) && [["pmin", "pmax"], `Paid ${f.pmin || 0}–${f.pmax || "∞"}`],
    (f.bmin || f.bmax) && [["bmin", "bmax"], `Balance ${f.bmin || 0}–${f.bmax || "∞"}`],
  ].filter(Boolean);
  const advancedCount = active.length;
  const clearKeys = (keys) => patch(Object.fromEntries([].concat(keys).map((k) => [k, ""])));

  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const pg = Math.min(page, pages);
  const shown = rows.slice((pg - 1) * PER, pg * PER);

  const billed = rows.reduce((a, s) => a + s.yearBilled, 0);
  const paid = rows.reduce((a, s) => a + s.paid, 0);
  const owed = rows.reduce((a, s) => a + s.balance, 0);
  const arrears = rows.reduce((a, s) => a + s.arrears, 0);
  const pickedCount = Object.values(picked).filter(Boolean).length;
  const targets = () => (pickedCount ? rows.filter((s) => picked[s.id]) : rows);
  const pickAll = (v) => setPicked((p) => ({ ...p, ...Object.fromEntries(rows.map((s) => [s.id, v])) }));

  const Y = new Date().getFullYear();
  const [Y0, Y1] = [`${Y}-01-01`, `${Y}-12-31`];
  const fetchSlim = async () => (await API.get("/fees/payments", { params: { slim: 1, limit: 10000 }, timeout: 60000 })).data.payments;

  const bulkStatements = async () => {
    const T = targets();
    if (!T.length) return toast.info("No students to print");
    setBusy("stmt");
    try {
      const all = await fetchSlim();
      const html = T.map((s) => {
        const mine = withBalances(s.billed, all.filter((p) => p.student === s.id));
        const inRange = mine.filter((p) => dateOnly(p.date) >= Y0 && dateOnly(p.date) <= Y1);
        return statementHTML({ school, s, from: Y0, to: Y1, rows: inRange });
      }).join("");
      printHTML(html);
    } catch (err) {
      toast.error(errMsg(err, "Failed to prepare statements"));
    } finally {
      setBusy("");
    }
  };

  const bulkReceipts = async () => {
    const T = targets();
    setBusy("rcpt");
    try {
      const all = await fetchSlim();
      const docs = [];
      T.forEach((s) => {
        const last = all.find((p) => p.student === s.id && p.status !== "reversed");
        if (!last) return;
        docs.push(receiptHTML({
          school,
          p: { ...last, sponsor: last.sponsorId ? s.sponsor?.name || "Sponsor" : null, recordedBy: "", student: { admissionNumber: s.admissionNumber, name: s.name, className: s.className } },
          balanceLabel: "Current balance",
          balance: s.balance,
        }));
      });
      if (!docs.length) return toast.info("No payments to print");
      printHTML(docs.join(""));
    } catch (err) {
      toast.error(errMsg(err, "Failed to prepare receipts"));
    } finally {
      setBusy("");
    }
  };

  const payTemplate = async () => {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
      ["Adm No", "Amount", "Date", "Method", "Reference", "Sponsor"],
      ["ADM-2026-001", 5000, todayISO(), "M-Pesa", "QWE123ABC", ""],
      ["ADM-2026-002", 15000, todayISO(), "Sponsor", "EFT-5521", "County Bursary Fund"],
    ]), "Payments");
    XLSX.writeFile(wb, "payments-import-template.xlsx");
  };

  const importPayments = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("import");
    try {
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
      const res = await API.post("/fees/payments/import", { rows: rowsOut }, { timeout: 180000 });
      open({ type: "importResult", result: res.data });
      onChanged();
    } catch (err) {
      toast.error(errMsg(err, "Import failed"));
    } finally {
      setBusy("");
    }
  };

  const importArrears = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("import");
    try {
      const rowsOut = await parseArrearsFile(file);
      if (!rowsOut.length) return toast.info("No rows found in that file");
      const res = await API.post("/fees/opening-balances/import", { rows: rowsOut }, { timeout: 180000 });
      open({ type: "importResult", result: res.data });
      onChanged();
    } catch (err) {
      toast.error(errMsg(err, "Import failed"));
    } finally {
      setBusy("");
    }
  };

  const remind = () => {
    const T = targets().filter((s) => s.parentDue > 0);
    T.length ? open({ type: "remind", ids: T.map((s) => s.id) }) : toast.info("No parents with balances");
  };

  const menuItem = "w-full text-left px-3 py-2 hover:bg-slate-50";

  return (
    <div className="space-y-4">
      {/* ---------------- filters: the ones used most stay visible, the rest fold away ---------------- */}
      <div className={`${card} p-4 space-y-3 print:hidden`}>
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            <input value={f.q} onChange={set("q")} placeholder="Search name or admission number…" className={`${inp} pl-8 py-2.5`} />
          </div>
          <button onClick={() => setPanel((p) => !p)} className={panel || advancedCount ? btnO : btn}>
            <i className="fa-solid fa-sliders mr-1" />More filters{advancedCount ? ` (${advancedCount})` : ""}
          </button>
        </div>

        <Choice label="Class" value={f.classId} onPick={(v) => patch({ classId: v })}
          options={[["", "All classes"], ...classes.map((c) => [c._id, c.name])]} />

        <div className="flex flex-wrap gap-1.5">
          {STATUS.map(([k, label]) => (
            <button key={k} onClick={() => patch({ status: k })}
              className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${f.status === k ? "bg-slate-800 border-slate-800 text-white" : "border-slate-300 bg-white hover:bg-slate-50"}`}>
              {label} <span className={f.status === k ? "text-slate-300" : "text-slate-400"}>{counts[k]}</span>
            </button>
          ))}
        </div>

        {panel && (
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <Choice label="Level" value={f.level} onPick={(v) => patch({ level: v })}
              options={[["", "All levels"], ["primary", "Primary"], ["jss", "JSS"], ["secondary", "Secondary"]]} />
            <Choice label="Stream" value={f.stream} onPick={(v) => patch({ stream: v })}
              options={[["", "All streams"], ...streams.map((s) => [s, s])]} />
            <Choice label="Sponsorship" value={f.sp} onPick={(v) => patch({ sp: v })}
              options={[["", "All"], ["yes", "Sponsored"], ["no", "Not sponsored"], ...sponsors.map((z) => [z.id, z.name])]} />
            <Choice label="Sort by" value={f.sort} onPick={(v) => patch({ sort: v })} options={Object.entries(SORTS)} />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[["Paid from (KES)", "pmin"], ["Paid to (KES)", "pmax"], ["Balance from (KES)", "bmin"], ["Balance to (KES)", "bmax"]].map(([l, k]) => (
                <label key={k} className={lbl}>{l}
                  <input type="number" min="0" value={f[k]} onChange={set(k)} className={`${inp} mt-1`} />
                </label>
              ))}
            </div>
          </div>
        )}

        {(active.length > 0 || f.q || f.classId || f.status) && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-400">Showing:</span>
            {f.classId && <Chip label={className(f.classId)} onX={() => clearKeys("classId")} />}
            {f.status && <Chip label={STATUS.find(([k]) => k === f.status)[1]} onX={() => clearKeys("status")} />}
            {active.map(([k, label]) => <Chip key={label} label={label} onX={() => clearKeys(k)} />)}
            <button onClick={() => { setF(BLANK); setPage(1); }} className="text-orange-600 font-semibold ml-1">Clear all</button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <Stat label="Students" value={rows.length} />
        <Stat label="Fees this year" value={kes(billed)} />
        <Stat label="Collected" value={kes(paid)} />
        <Stat label="Arrears (earlier terms)" value={kes(arrears)} red={arrears > 0} />
        <Stat label="Total owed" value={kes(owed)} red />
        <Stat label="Collection rate" value={`${billed + arrears ? Math.round((paid / (billed + arrears)) * 100) : 0}%`} />
      </div>

      <div className="flex flex-wrap gap-2 items-center print:hidden">
        <span className="text-xs text-slate-500 mr-auto">
          {pickedCount ? `${pickedCount} selected — actions apply to them` : `Actions apply to all ${rows.length} filtered students`}
        </span>
        <button onClick={bulkStatements} disabled={!!busy} className={btn}><i className="fa-solid fa-print text-orange-500 mr-1" />{busy === "stmt" ? "Preparing…" : "Statements"}</button>
        <button onClick={bulkReceipts} disabled={!!busy} className={btn}><i className="fa-solid fa-receipt text-orange-500 mr-1" />{busy === "rcpt" ? "Preparing…" : "Last receipts"}</button>
        <button onClick={remind} className={btn}><i className="fa-solid fa-paper-plane text-orange-500 mr-1" />Reminders</button>
        <details className="relative">
          <summary className={`${btnO} list-none cursor-pointer`}><i className="fa-solid fa-file-import mr-1" />{busy === "import" ? "Working…" : "Import"}</summary>
          <div className="absolute right-0 z-20 mt-1 w-60 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
            <button className={menuItem} disabled={!!busy} onClick={() => payFile.current?.click()}>Import payments</button>
            <button className={menuItem} onClick={payTemplate}>Payments template</button>
            <button className={`${menuItem} border-t border-slate-100`} disabled={!!busy} onClick={() => arrFile.current?.click()}>Import opening arrears</button>
            <button className={menuItem} onClick={arrearsTemplate}>Opening arrears template</button>
          </div>
        </details>
        <input ref={payFile} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={importPayments} />
        <input ref={arrFile} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={importArrears} />
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-3 py-3"><input type="checkbox" title="Select all filtered" onChange={(e) => pickAll(e.target.checked)} /></th>
              <th className="px-3 py-3">Adm</th><th className="px-3 py-3">Student</th><th className="px-3 py-3">Class</th>
              <th className="px-3 py-3">Fees</th><th className="px-3 py-3">Arrears</th><th className="px-3 py-3">Sponsor</th>
              <th className="px-3 py-3">Paid</th><th className="px-3 py-3 w-28">Progress</th><th className="px-3 py-3">Balance</th>
              <th className="px-3 py-3">Last paid</th><th className="px-3 py-3 text-right print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={12} className="p-6 text-center text-slate-400">Loading…</td></tr>
            ) : shown.length === 0 ? (
              <tr><td colSpan={12} className="p-6 text-center text-slate-400">No students match these filters</td></tr>
            ) : (
              shown.map((s) => {
                const p = s.billed ? Math.min(100, Math.round((s.paid / s.billed) * 100)) : 0;
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2"><input type="checkbox" checked={!!picked[s.id]} onChange={(e) => setPicked((x) => ({ ...x, [s.id]: e.target.checked }))} /></td>
                    <td className="px-3 py-2 font-mono font-semibold">{s.admissionNumber}</td>
                    <td className="px-3 py-2">{s.name}</td>
                    <td className="px-3 py-2">{s.className}{s.stream ? ` ${s.stream}` : ""}</td>
                    <td className="px-3 py-2">{s.yearBilled ? kes(s.yearBilled) : <span className="text-slate-300">—</span>}</td>
                    <td className="px-3 py-2">
                      {s.arrears > 0 ? (
                        <>
                          <span className="font-semibold text-red-600">{kes(s.arrears)}</span>
                          <div className="text-[10px] text-slate-400">{[s.arrearsBF && `earlier years ${kes(s.arrearsBF)}`, s.arrearsTerms && `earlier terms ${kes(s.arrearsTerms)}`].filter(Boolean).join(" · ")}</div>
                        </>
                      ) : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-3 py-2">
                      {s.sponsor ? (
                        <>
                          <Badge>{s.sponsor.name}</Badge>
                          <div className="text-[10px] text-slate-400">{kes(s.pledge)} · {s.sponsorOutstanding ? `owes ${kes(s.sponsorOutstanding)}` : "remitted"}</div>
                        </>
                      ) : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="px-3 py-2">{kes(s.paid)}</td>
                    <td className="px-3 py-2">
                      <div className="h-2 bg-slate-100 rounded-full"><div className={`h-2 rounded-full ${p >= 100 ? "bg-emerald-500" : "bg-orange-400"}`} style={{ width: `${p}%` }} /></div>
                    </td>
                    <td className={`px-3 py-2 font-semibold ${!s.billed ? "text-slate-400" : s.balance > 0 ? "text-red-600" : "text-emerald-600"}`}>
                      {!s.billed ? "No invoice" : s.balance > 0 ? kes(s.balance) : "Cleared"}
                      {s.sponsor && s.balance > 0 && <div className="text-[10px] font-normal text-slate-400">parent: {kes(s.parentDue)}</div>}
                    </td>
                    <td className="px-3 py-2 text-slate-500">{s.lastPaidAt ? fmtDate(s.lastPaidAt) : "—"}</td>
                    <td className="px-3 py-2 text-right print:hidden">
                      <button onClick={() => open({ type: "pay", studentId: s.id })} className="text-orange-600 font-semibold hover:underline mr-3">Pay</button>
                      <details className="relative inline-block text-left">
                        <summary className="list-none cursor-pointer text-slate-400 hover:text-slate-700 px-1"><i className="fa-solid fa-ellipsis-vertical" /></summary>
                        <div className="absolute right-0 z-20 mt-1 w-36 bg-white border border-slate-200 rounded-lg shadow-lg py-1">
                          <button className={menuItem} onClick={() => open({ type: "statement", studentId: s.id })}>Statement</button>
                          <button className={menuItem} onClick={() => open({ type: "assign", studentId: s.id })}>Sponsor</button>
                          <button className={menuItem} onClick={() => (s.parentDue > 0 ? open({ type: "remind", ids: [s.id] }) : toast.info("Nothing due from the parent"))}>Remind</button>
                        </div>
                      </details>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        <div className="flex justify-between items-center text-xs px-4 py-3 border-t border-slate-100 print:hidden">
          <span>Showing {rows.length ? (pg - 1) * PER + 1 : 0}–{Math.min(pg * PER, rows.length)} of {rows.length}</span>
          <div className="flex items-center gap-2">
            <button className={btn} disabled={pg <= 1} onClick={() => setPage(pg - 1)}>Prev</button>
            <span>Page {pg} / {pages}</span>
            <button className={btn} disabled={pg >= pages} onClick={() => setPage(pg + 1)}>Next</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Choice({ label, options, value, onPick }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-semibold text-slate-500 w-full sm:w-24">{label}</span>
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onPick(key)}
          className={`text-xs font-semibold px-3 py-1.5 rounded-lg border ${value === key ? "bg-orange-500 border-orange-500 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

function Chip({ label, onX }) {
  return (
    <span className="inline-flex items-center gap-1 bg-orange-50 text-orange-700 border border-orange-200 rounded-full pl-2.5 pr-1.5 py-0.5 font-semibold">
      {label}
      <button onClick={onX} className="text-orange-400 hover:text-orange-700" aria-label={`Remove ${label}`}><i className="fa-solid fa-xmark text-[9px]" /></button>
    </span>
  );
}
