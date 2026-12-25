// src/components/admin/student/StudentExportModal.jsx
import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import MoreFields from "./MoreFields";

const btn = "text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40";
const btnO = "text-xs font-bold px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-40";

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
const age = (d) => (d ? Math.floor((Date.now() - new Date(d)) / (365.25 * 864e5)) : "");
const iso = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");
const kes = (n) => (n === "" || n == null ? "" : Math.round(n).toLocaleString("en-KE"));
const primary = (s) => s.guardians?.find((g) => g.isPrimaryContact) || s.guardians?.[0];
const second = (s) => s.guardians?.find((g) => g !== primary(s));

// Mirrors the server's columns so the preview shows exactly what the file will contain.
const COLS = [
  ["Admission No", "base", (s) => s.admissionNumber],
  ["First Name", "base", (s) => s.firstName],
  ["Last Name", "base", (s) => s.lastName],
  ["Gender", "base", (s) => cap(s.gender)],
  ["Date of Birth", "base", (s) => iso(s.dateOfBirth)],
  ["Age", "base", (s) => age(s.dateOfBirth)],
  ["Class", "base", (s) => s.class?.name || ""],
  ["Stream", "base", (s) => s.stream || ""],
  ["Dorm", "base", (s) => s.dorm?.name || ""],
  ["Status", "base", (s) => cap(s.status)],
  ["Admission Date", "admission", (s) => iso(s.admissionDate)],
  ["Enrolled Year", "admission", (s) => s.enrolledAcademicYear || ""],
  ["Role / Title", "admission", (s) => s.displayRole || ""],
  ["Guardian Name", "guardians", (s) => primary(s)?.name || ""],
  ["Guardian Relationship", "guardians", (s) => primary(s)?.relationship || ""],
  ["Guardian Phone", "guardians", (s) => primary(s)?.phone || ""],
  ["Guardian Email", "guardians", (s) => primary(s)?.email || ""],
  ["Guardian 2 Name", "guardians", (s) => second(s)?.name || ""],
  ["Guardian 2 Phone", "guardians", (s) => second(s)?.phone || ""],
  ["Fee Billed", "fees", (s) => kes(s.fees?.hasInvoice ? s.fees.billed : "")],
  ["Fee Paid", "fees", (s) => kes(s.fees?.hasInvoice ? s.fees.paid : "")],
  ["Fee Balance", "fees", (s) => kes(s.fees?.hasInvoice ? s.fees.balance : "")],
  ["Fee Status", "fees", (s) => (!s.fees?.hasInvoice ? "No invoice" : s.fees.balance > 0 ? "Owing" : "Cleared")],
];

const GROUPS = [
  ["guardians", "Guardian details", "Names, relationship, phones and emails"],
  ["admission", "Admission details", "Admission date, enrolled year, role / title"],
  ["fees", "Fee position", "Billed, paid, balance and status for the current year"],
];

export default function StudentExportModal({ filters, sample, matching, onClose }) {
  const [format, setFormat] = useState("xlsx");
  const [scope, setScope] = useState("view"); // view | all
  const [groups, setGroups] = useState({ guardians: true, admission: false, fees: false });
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState([]);

  const filtered = Boolean(filters.search || filters.classId || filters.fee || filters.status !== "active");
  const cols = useMemo(() => COLS.filter(([, g]) => g === "base" || groups[g]), [groups]);

  const params = () => {
    const p = { format, groups: Object.keys(groups).filter((g) => groups[g]).join(",") };
    if (scope === "all") p.status = "all";
    else {
      if (filters.search) p.search = filters.search;
      if (filters.classId) p.classId = filters.classId;
      if (filters.fee) p.fee = filters.fee;
      p.status = filters.status || "active";
    }
    if (fields.length) p.fields = fields.join(",");
    return p;
  };

  const download = async () => {
    setBusy(true);
    try {
      const res = await API.get("/students/export", { params: params(), responseType: "blob", timeout: 180000 });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `students-${new Date().toISOString().slice(0, 10)}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Export ready");
      onClose();
    } catch {
      toast.error("Export failed");
    } finally {
      setBusy(false);
    }
  };

  const Radio = ({ value, current, set, title, hint }) => (
    <button
      type="button"
      onClick={() => set(value)}
      className={`text-left rounded-xl border p-3 transition ${current === value ? "border-orange-400 bg-orange-50 ring-2 ring-orange-200" : "border-slate-200 hover:border-orange-300"}`}
    >
      <p className="font-bold text-xs">{title}</p>
      <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-start justify-center p-4 overflow-y-auto print:hidden"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div className="bg-white rounded-2xl w-full max-w-3xl mt-8 shadow-xl text-xs">
        <div className="flex items-start justify-between px-6 pt-5">
          <div>
            <h3 className="font-bold text-lg">Export students</h3>
            <p className="text-slate-500">Choose what to include. The file is built on the server, so large schools are never cut off.</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Close"><i className="fa-solid fa-xmark text-xl" /></button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-500 mb-2">Which students</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <Radio value="view" current={scope} set={setScope} title="What I'm viewing" hint={`Current filters${filtered ? " (search / class / status / fees applied)" : ""} · about ${matching} student${matching === 1 ? "" : "s"}`} />
              <Radio value="all" current={scope} set={setScope} title="Everyone" hint="All students in every status, including archived and graduated" />
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase text-slate-500 mb-2">Format</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <Radio value="xlsx" current={format} set={setFormat} title="Excel (.xlsx)" hint="Formatted, with a Summary by class sheet and an Export info sheet" />
              <Radio value="csv" current={format} set={setFormat} title="CSV" hint="Plain file for other systems" />
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase text-slate-500 mb-2">Extra details</p>
            <div className="grid sm:grid-cols-3 gap-3">
              {GROUPS.map(([key, title, hint]) => (
                <label key={key} className={`rounded-xl border p-3 cursor-pointer ${groups[key] ? "border-orange-400 bg-orange-50" : "border-slate-200"}`}>
                  <span className="flex items-center gap-2 font-bold">
                    <input type="checkbox" className="accent-orange-500" checked={groups[key]} onChange={(e) => setGroups((g) => ({ ...g, [key]: e.target.checked }))} />
                    {title}
                  </span>
                  <span className="block text-[11px] text-slate-500 mt-1">{hint}</span>
                </label>
              ))}
            </div>
          </div>

          <MoreFields value={fields} onChange={setFields} />

          <div>
            <p className="text-[11px] font-bold uppercase text-slate-500 mb-2">
              Preview · {cols.length} columns{fields.length > 0 && ` + up to ${fields.length} more in the file`}
            </p>
            <div className="rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left whitespace-nowrap">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px]">
                  <tr>{cols.map(([h]) => <th key={h} className="px-3 py-2">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sample.length === 0 ? (
                    <tr><td colSpan={cols.length} className="px-3 py-4 text-center text-slate-400">No students in the current view to preview.</td></tr>
                  ) : (
                    sample.map((s) => (
                      <tr key={s._id}>{cols.map(([h, , get]) => <td key={h} className="px-3 py-2">{get(s) || <span className="text-slate-300">—</span>}</td>)}</tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">To import extra details again, choose the same fields under More details on the import screen.</p>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl flex justify-end gap-2">
          <button onClick={onClose} disabled={busy} className={btn}>Cancel</button>
          <button onClick={download} disabled={busy} className={btnO}>
            <i className={`fa-solid ${busy ? "fa-spinner fa-spin" : "fa-file-export"} mr-1.5`} />{busy ? "Preparing…" : `Export ${format === "xlsx" ? "Excel" : "CSV"}`}
          </button>
        </div>
      </div>
    </div>
  );
}
