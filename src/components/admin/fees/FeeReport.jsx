import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { printHTML } from "../../../utils/printDoc";
import { Chip } from "../exams/examKit";

const money = (n) => `KES ${Number(n || 0).toLocaleString()}`;
const COLUMNS = [["Adm No", "admissionNumber"], ["Student Name", "name"], ["Class", "className"], ["Billed", "billed"], ["Paid", "paid"], ["Balance", "balance"], ["Arrears", "arrears"], ["Total Due", "totalDue"]];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const toHTML = (d) => {
  const cell = (tag, v, i) => `<${tag} style="border:1px solid #e2e8f0;padding:5px;text-align:${i > 2 ? "right" : "left"}">${esc(v)}</${tag}>`;
  const row = (r, tag = "td") => `<tr>${COLUMNS.map(([, k], i) => cell(tag, i > 2 ? money(r[k]) : r[k], i)).join("")}</tr>`;
  return `<div class="pg"><h2 style="text-align:center;margin:0">${esc(d.school.name)}</h2>
    <h3 style="text-align:center;margin:4px 0">${esc(d.title)}</h3>
    <p style="text-align:center;font-size:11px">${esc(d.subtitle)}</p>
    <table style="width:100%;border-collapse:collapse;font-size:10px">
    <thead><tr style="background:#ffedd5">${COLUMNS.map(([h], i) => cell("th", h, i)).join("")}</tr></thead>
    <tbody>${d.rows.map((r) => row(r)).join("")}${row({ ...d.totals, name: "TOTAL" }, "th")}</tbody></table></div>`;
};

export default function FeeReport({ classes }) {
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState({ period: "term", classId: "", stream: "", owing: "false", stamp: "date" });
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const streams = classes.find((c) => c._id === filters.classId)?.streams || [];
  const set = (change) => setFilters((f) => ({ ...f, ...change }));
  const params = () => Object.fromEntries(Object.entries(filters).filter(([, v]) => v));

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setData(null);
    API.get("/fee-report", { params: params(), timeout: 60000 })
      .then((r) => alive && setData(r.data))
      .catch((err) => alive && toast.error(err.response?.data?.message || "Failed to load the report"));
    return () => { alive = false; };
  }, [open, filters]);

  const excel = async () => {
    setBusy(true);
    try {
      const res = await API.get("/fee-report", { params: { ...params(), format: "xlsx" }, responseType: "blob", timeout: 60000 });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${data.title.replace(/[^a-z0-9]+/gi, "-")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Download failed");
    } finally {
      setBusy(false);
    }
  };

  const chips = (label, options, key, extra) => (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-semibold text-slate-500 w-full sm:w-20">{label}</span>
      {options.map(([value, text]) => <Chip key={value} on={filters[key] === value} onClick={() => set({ [key]: value, ...extra })}>{text}</Chip>)}
    </div>
  );

  return (
    <>
      <button onClick={() => setOpen(true)} className="border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold bg-white print:hidden">
        <i className="fa-solid fa-file-arrow-down text-orange-500 mr-1" />Download balances
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-white w-full max-w-5xl h-[94vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl">
            <div className="p-4 space-y-2 border-b border-slate-200">
              <div className="flex justify-between gap-3">
                <h3 className="font-bold">Download preview</h3>
                <button onClick={() => setOpen(false)} aria-label="Close" className="text-slate-400"><i className="fa-solid fa-xmark text-lg" /></button>
              </div>
              {chips("Period", [["term", "This term"], ["year", "Whole year"]], "period")}
              {chips("Class", [["", "All classes"], ...classes.map((c) => [c._id, c.name])], "classId", { stream: "" })}
              {streams.length > 0 && chips("Stream", [["", "All streams"], ...streams.map((s) => [s.name, s.name])], "stream")}
              {chips("Students", [["false", "Everyone"], ["true", "Owing only"]], "owing")}
              {chips("Heading", [["date", "Academic year and date"], ["year", "Academic year"], ["none", "Neither"]], "stamp")}
            </div>

            {!data ? <p className="p-6 text-center text-sm text-slate-400">Loading…</p> : (
              <>
                <div className="text-center p-3">
                  <p className="font-bold">{data.school.name}</p>
                  <p className="text-sm font-semibold">{data.title}</p>
                  <p className="text-xs text-slate-500">{data.subtitle}</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs whitespace-nowrap">
                    <thead className="bg-orange-500 text-white">
                      <tr>{COLUMNS.map(([h], i) => <th key={h} className={`px-3 py-2 ${i > 2 ? "text-right" : "text-left"}`}>{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.rows.map((r) => (
                        <tr key={r.admissionNumber}>
                          {COLUMNS.map(([, k], i) => <td key={k} className={`px-3 py-2 ${i > 2 ? "text-right" : ""} ${k === "name" ? "font-semibold min-w-[12rem]" : ""}`}>{i > 2 ? money(r[k]) : r[k]}</td>)}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100 font-bold">
                      <tr><td colSpan={3} className="px-3 py-2">TOTAL · {data.rows.length} students</td>{COLUMNS.slice(3).map(([, k]) => <td key={k} className="px-3 py-2 text-right">{money(data.totals[k])}</td>)}</tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}

            <div className="sticky bottom-0 bg-white p-3 border-t border-slate-200 flex justify-end gap-2">
              <Chip disabled={!data?.rows.length} onClick={() => printHTML(toHTML(data))}>PDF / Print</Chip>
              <Chip on disabled={busy || !data?.rows.length} onClick={excel}>{busy ? "Preparing…" : "Download Excel"}</Chip>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
