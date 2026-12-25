import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../api/axios";
import { printHTML } from "../utils/printDoc";
import { Chip } from "./admin/exams/examKit";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export default function ExportPreview({ title, columns, rows, year, disabled }) {
  const [open, setOpen] = useState(false);
  const [school, setSchool] = useState(null);
  const [stamp, setStamp] = useState("date");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) API.get("/school-config").then((r) => setSchool(r.data.school)).catch(() => {});
  }, [open]);

  const academicYear = year || school?.academicYears?.find((y) => y.isCurrent)?.year;
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const subtitle = [
    stamp !== "none" && academicYear && `Academic year ${academicYear}`,
    stamp === "date" && `Date: ${date}`,
  ].filter(Boolean).join(" · ");
  const doc = { school: school?.name || "", title, subtitle, columns, rows };

  const excel = async () => {
    setBusy(true);
    try {
      const res = await API.post("/export/xlsx", doc, { responseType: "blob", timeout: 60000 });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title.replace(/[^a-z0-9]+/gi, "-")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Download failed");
    } finally {
      setBusy(false);
    }
  };

  const pdf = () => {
    const line = (cells, tag) => `<tr>${cells.map((c) => `<${tag} style="border:1px solid #e2e8f0;padding:4px;text-align:left">${esc(c)}</${tag}>`).join("")}</tr>`;
    printHTML(`<div class="pg"><h2 style="text-align:center;margin:0">${esc(doc.school)}</h2>
      <h3 style="text-align:center;margin:4px 0">${esc(title)}</h3><p style="text-align:center;font-size:11px">${esc(subtitle)}</p>
      <table style="width:100%;border-collapse:collapse;font-size:9px">
      <thead style="background:#ffedd5">${line(columns, "th")}</thead><tbody>${rows.map((r) => line(r, "td")).join("")}</tbody></table></div>`);
  };

  return (
    <>
      <Chip disabled={disabled || !rows.length} onClick={() => setOpen(true)}>Preview and download</Chip>
      {open && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-end sm:items-center justify-center sm:p-4 print:hidden">
          <div className="bg-white w-full max-w-5xl h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl">
            <div className="p-4 space-y-2 border-b border-slate-200">
              <div className="flex justify-between">
                <h3 className="font-bold">Download preview</h3>
                <button onClick={() => setOpen(false)} aria-label="Close" className="text-slate-400"><i className="fa-solid fa-xmark text-lg" /></button>
              </div>
              <div className="flex flex-wrap gap-2">
                {[["date", "Academic year and date"], ["year", "Academic year"], ["none", "Neither"]].map(([key, label]) => (
                  <Chip key={key} on={stamp === key} onClick={() => setStamp(key)}>{label}</Chip>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-auto">
              <div className="text-center p-3">
                <p className="font-bold">{doc.school}</p>
                <p className="text-sm font-semibold">{title}</p>
                <p className="text-xs text-slate-500">{subtitle}</p>
              </div>
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="bg-orange-500 text-white sticky top-0">
                  <tr>{columns.map((c) => <th key={c} className="px-3 py-2">{c}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-3 py-2">{c}</td>)}</tr>)}
                </tbody>
              </table>
            </div>
            <div className="p-3 border-t border-slate-200 flex justify-end gap-2">
              <Chip onClick={pdf}>PDF / Print</Chip>
              <Chip on disabled={busy} onClick={excel}>{busy ? "Preparing…" : "Download Excel"}</Chip>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
