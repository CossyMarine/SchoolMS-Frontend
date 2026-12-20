// src/components/admin/fees/StudentsView.jsx
import { useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { printHTML, statementHTML, receiptHTML, fmtDate } from "../../../utils/printDoc";
import { card, btn, btnO, inp, lbl, kes, errMsg, localISO, todayISO, dateOnly, withBalances, Stat, Badge } from "./shared";

const PER = 25;
const BLANK = { q: "", level: "", classId: "", stream: "", status: "", sp: "", pmin: "", pmax: "", bmin: "", bmax: "", sort: "adm" };
const num = (v) => (v === "" ? null : Number(v));

export default function StudentsView({ students, sponsors, classes, school, loading, open, onChanged }) {
  const [f, setF] = useState(BLANK);
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState({});
  const [busy, setBusy] = useState("");
  const fileRef = useRef(null);

  const set = (k) => (e) => {
    setF((p) => ({ ...p, [k]: e.target.value }));
    setPage(1);
  };

  const streams = useMemo(() => [...new Set(students.map((s) => s.stream).filter(Boolean))].sort(), [students]);

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const [pmin, pmax, bmin, bmax] = [num(f.pmin), num(f.pmax), num(f.bmin), num(f.bmax)];
    const list = students.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q) && !s.admissionNumber.toLowerCase().includes(q)) return false;
      if (f.level && s.level !== f.level) return false;
      if (f.classId && s.classId !== f.classId) return false;
      if (f.stream && s.stream !== f.stream) return false;
      if (f.status === "cleared" && !(s.billed > 0 && s.balance <= 0)) return false;
      if (f.status === "partial" && !(s.paid > 0 && s.balance > 0)) return false;
      if (f.status === "none" && !(s.billed > 0 && s.paid === 0)) return false;
      if (f.status === "noinv" && s.billed !== 0) return false;
      if (f.sp === "yes" && !s.sponsor) return false;
      if (f.sp === "no" && s.sponsor) return false;
      if (f.sp && f.sp !== "yes" && f.sp !== "no" && s.sponsor?.id !== f.sp) return false;
      if (pmin !== null && s.paid < pmin) return false;
      if (pmax !== null && s.paid > pmax) return false;
      if (bmin !== null && s.balance < bmin) return false;
      if (bmax !== null && s.balance > bmax) return false;
      return true;
    });
    const by = {
      adm: (a, b) => a.admissionNumber.localeCompare(b.admissionNumber),
      name: (a, b) => a.name.localeCompare(b.name),
      "bal-d": (a, b) => b.balance - a.balance,
      "bal-a": (a, b) => a.balance - b.balance,
      "paid-d": (a, b) => b.paid - a.paid,
    }[f.sort];
    return list.sort(by);
  }, [students, f]);

  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const pg = Math.min(page, pages);
  const shown = rows.slice((pg - 1) * PER, pg * PER);

  const billed = rows.reduce((a, s) => a + s.billed, 0);
  const paid = rows.reduce((a, s) => a + s.paid, 0);
  const pledges = rows.reduce((a, s) => a + s.pledge, 0);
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
        const last = all.find((p) => p.student === s.id && p.status !== "reversed"); // newest first
        if (!last) return;
        docs.push(
          receiptHTML({
            school,
            p: { ...last, sponsor: last.sponsorId ? s.sponsor?.name || "Sponsor" : null, recordedBy: "", student: { admissionNumber: s.admissionNumber, name: s.name, className: s.className } },
            balanceLabel: "Current balance",
            balance: s.balance,
          })
        );
      });
      if (!docs.length) return toast.info("No payments to print");
      printHTML(docs.join(""));
    } catch (err) {
      toast.error(errMsg(err, "Failed to prepare receipts"));
    } finally {
      setBusy("");
    }
  };

  const exportXLSX = async () => {
    setBusy("xlsx");
    try {
      const XLSX = await import("xlsx");
      const T = targets();
      const ids = new Set(T.map((s) => s.id));
      const byId = new Map(students.map((s) => [s.id, s]));
      const all = (await fetchSlim()).filter((p) => ids.has(p.student) && p.status !== "reversed");

      const fees = T.map((s) => ({
        "Adm No": s.admissionNumber, Name: s.name, Class: s.className, Stream: s.stream, Fee: s.billed,
        Sponsor: s.sponsor?.name || "", "Sponsor Pledge": s.pledge, "Sponsor Outstanding": s.sponsorOutstanding,
        Paid: s.paid, Arrears: s.balance, "Parent Due": s.parentDue,
        "% Paid": s.billed ? Math.round((s.paid / s.billed) * 100) : 0, "Last Payment": dateOnly(s.lastPaidAt),
      }));
      fees.push({
        "Adm No": "TOTAL", Fee: T.reduce((a, s) => a + s.billed, 0), "Sponsor Pledge": T.reduce((a, s) => a + s.pledge, 0),
        Paid: T.reduce((a, s) => a + s.paid, 0), Arrears: T.reduce((a, s) => a + s.balance, 0), "Parent Due": T.reduce((a, s) => a + s.parentDue, 0),
      });
      const tx = all.map((p) => ({
        Date: dateOnly(p.date), Receipt: p.receiptNumber, "Adm No": byId.get(p.student)?.admissionNumber, Student: byId.get(p.student)?.name,
        Method: p.method, Reference: p.reference, Amount: p.amount,
      }));
      const sp = sponsors.map((z) => ({ Sponsor: z.name, Students: z.students.length, Pledged: z.pledged, Received: z.received, Outstanding: z.outstanding }));

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fees), "Fees");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tx), "Transactions");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sp), "Sponsors");
      XLSX.writeFile(wb, `fees-${todayISO()}.xlsx`);
    } catch (err) {
      toast.error(errMsg(err, "Export failed"));
    } finally {
      setBusy("");
    }
  };

  const template = async () => {
    const XLSX = await import("xlsx");
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Adm No", "Amount", "Date", "Method", "Reference", "Sponsor"],
        ["ADM-2026-001", 5000, todayISO(), "M-Pesa", "QWE123ABC", ""],
        ["ADM-2026-002", 15000, todayISO(), "Sponsor", "EFT-5521", "County Bursary Fund"],
      ]),
      "Payments"
    );
    XLSX.writeFile(wb, "payments-import-template.xlsx");
  };

  const importFile = async (e) => {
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
          amount: Number(g("amount")),
          date: d,
          method: String(g("method")).trim(),
          reference: String(g("reference", "ref")).trim(),
          sponsor: String(g("sponsor")).trim(),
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

  const sel = (k, children) => (
    <label className={lbl}>
      {k.label}
      <select value={f[k.key]} onChange={set(k.key)} className={`${inp} mt-1`}>{children}</select>
    </label>
  );
  const numIn = (label, key) => (
    <label className={lbl}>
      {label}
      <input type="number" min="0" value={f[key]} onChange={set(key)} className={`${inp} mt-1`} />
    </label>
  );

  return (
    <div className="space-y-4">
      <div className={`${card} p-4 print:hidden`}>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <label className={`${lbl} col-span-2`}>
            Search
            <input value={f.q} onChange={set("q")} placeholder="Name or adm no..." className={`${inp} mt-1`} />
          </label>
          {sel({ label: "Level", key: "level" }, <>
            <option value="">All levels</option><option value="primary">Primary</option><option value="jss">JSS</option><option value="secondary">Secondary</option>
          </>)}
          {sel({ label: "Class", key: "classId" }, <>
            <option value="">All classes</option>{classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </>)}
          {sel({ label: "Stream", key: "stream" }, <>
            <option value="">All streams</option>{streams.map((s) => <option key={s}>{s}</option>)}
          </>)}
          {sel({ label: "Status", key: "status" }, <>
            <option value="">All</option><option value="cleared">Cleared</option><option value="partial">Partial</option>
            <option value="none">Nothing paid</option><option value="noinv">No invoice</option>
          </>)}
          {sel({ label: "Sponsorship", key: "sp" }, <>
            <option value="">All</option><option value="yes">Sponsored</option><option value="no">Not sponsored</option>
            {sponsors.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </>)}
          {numIn("Paid from (KES)", "pmin")}
          {numIn("Paid to (KES)", "pmax")}
          {numIn("Arrears from (KES)", "bmin")}
          {numIn("Arrears to (KES)", "bmax")}
          {sel({ label: "Sort by", key: "sort" }, <>
            <option value="adm">Adm no</option><option value="name">Name</option><option value="bal-d">Arrears high-low</option>
            <option value="bal-a">Arrears low-high</option><option value="paid-d">Paid high-low</option>
          </>)}
          <button type="button" onClick={() => { setF(BLANK); setPage(1); }} className={`${btn} self-end`}>Clear filters</button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <Stat label="Students" value={rows.length} />
        <Stat label="Billed" value={kes(billed)} />
        <Stat label="Collected" value={kes(paid)} />
        <Stat label="Arrears" value={kes(rows.reduce((a, s) => a + s.balance, 0))} red />
        <Stat label="Collection rate" value={`${billed ? Math.round((paid / billed) * 100) : 0}%`} />
        <Stat label="Sponsor pledges" value={kes(pledges)} />
      </div>

      <div className="flex flex-wrap gap-2 items-center print:hidden">
        <span className="text-xs text-slate-500 mr-auto">
          {pickedCount ? `${pickedCount} selected: actions apply to selected students` : `No selection: actions apply to all ${rows.length} filtered students`}
        </span>
        <button onClick={bulkStatements} disabled={!!busy} className={btn}><i className="fa-solid fa-print text-orange-500 mr-1" />{busy === "stmt" ? "Preparing…" : "Print statements"}</button>
        <button onClick={bulkReceipts} disabled={!!busy} className={btn}><i className="fa-solid fa-receipt text-orange-500 mr-1" />{busy === "rcpt" ? "Preparing…" : "Print last receipts"}</button>
        <button onClick={() => { const T = targets().filter((s) => s.parentDue > 0); T.length ? open({ type: "remind", ids: T.map((s) => s.id) }) : toast.info("No parents with balances"); }} className={btn}><i className="fa-solid fa-paper-plane text-orange-500 mr-1" />Reminders</button>
        <button onClick={exportXLSX} disabled={!!busy} className={btnO}><i className="fa-solid fa-file-excel mr-1" />{busy === "xlsx" ? "Exporting…" : "Export Excel"}</button>
        <button onClick={() => fileRef.current?.click()} disabled={!!busy} className={btn}><i className="fa-solid fa-file-import text-orange-500 mr-1" />{busy === "import" ? "Importing…" : "Import payments"}</button>
        <button onClick={template} className={btn}>Template</button>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={importFile} />
      </div>

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-3 py-3"><input type="checkbox" title="Select all filtered" onChange={(e) => pickAll(e.target.checked)} /></th>
              <th className="px-3 py-3">Adm</th><th className="px-3 py-3">Student</th><th className="px-3 py-3">Class</th>
              <th className="px-3 py-3">Fee</th><th className="px-3 py-3">Sponsor</th><th className="px-3 py-3">Paid</th>
              <th className="px-3 py-3 w-28">Progress</th><th className="px-3 py-3">Balance</th><th className="px-3 py-3">Last paid</th>
              <th className="px-3 py-3 text-right print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={11} className="p-6 text-center text-slate-400">Loading…</td></tr>
            ) : shown.length === 0 ? (
              <tr><td colSpan={11} className="p-6 text-center text-slate-400">No students match these filters</td></tr>
            ) : (
              shown.map((s) => {
                const p = s.billed ? Math.min(100, Math.round((s.paid / s.billed) * 100)) : 0;
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2"><input type="checkbox" checked={!!picked[s.id]} onChange={(e) => setPicked((x) => ({ ...x, [s.id]: e.target.checked }))} /></td>
                    <td className="px-3 py-2 font-mono font-semibold">{s.admissionNumber}</td>
                    <td className="px-3 py-2">{s.name}</td>
                    <td className="px-3 py-2">{s.className}{s.stream ? ` ${s.stream}` : ""}</td>
                    <td className="px-3 py-2">{s.billed ? kes(s.billed) : <span className="text-slate-300">—</span>}</td>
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
                      <button onClick={() => open({ type: "statement", studentId: s.id })} className="text-slate-600 hover:underline mr-3">Statement</button>
                      <button onClick={() => open({ type: "assign", studentId: s.id })} className="text-blue-600 hover:underline mr-3">Sponsor</button>
                      <button onClick={() => (s.parentDue > 0 ? open({ type: "remind", ids: [s.id] }) : toast.info("Nothing due from the parent"))} className="text-slate-500 hover:underline">Remind</button>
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
