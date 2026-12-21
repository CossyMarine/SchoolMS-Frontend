// src/components/admin/student/StudentImportModal.jsx
import { Fragment, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const PAGE = 25;
const MAX_MB = 5;
const FIELD_KEYS = [
  "admissionNumber", "firstName", "lastName", "gender", "dateOfBirth", "className", "stream", "dorm",
  "guardianName", "guardianRelationship", "guardianPhone", "guardianEmail",
  "guardian2Name", "guardian2Relationship", "guardian2Phone",
];

const inp = "w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";
const lbl = "block text-[10px] font-bold uppercase text-slate-500 mb-1";
const btn = "text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed";
const btnO = "text-xs font-bold px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-40 disabled:cursor-not-allowed";

const streamNames = (c) => (c?.streams || []).map((s) => (typeof s === "string" ? s : s.name));
const strip = (r) => ({ row: r.row, fullName: "", ...Object.fromEntries(FIELD_KEYS.map((k) => [k, r[k] ?? ""])) });
const errText = (err, fb) => err?.response?.data?.message || fb;

const saveBlob = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

const STATUS_ICON = {
  ok: <i className="fa-solid fa-circle-check text-emerald-500" title="Ready" />,
  warning: <i className="fa-solid fa-triangle-exclamation text-amber-500" title="Needs a look" />,
  error: <i className="fa-solid fa-circle-xmark text-red-500" title="Will be skipped" />,
};

function Stat({ label, value, tone = "", hint, active, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={`text-left bg-white rounded-xl border p-3 ${onClick ? "hover:border-orange-300" : ""} ${active ? "border-orange-400 ring-2 ring-orange-200" : "border-slate-200"}`}
    >
      <p className="text-[10px] font-semibold text-slate-500 uppercase">{label}</p>
      <p className={`text-xl font-bold ${tone}`}>{value}</p>
      {hint && <p className="text-[10px] text-slate-400">{hint}</p>}
    </Tag>
  );
}

export default function StudentImportModal({ classes, onClose, onImported }) {
  const [step, setStep] = useState("upload"); // upload | review | done
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(""); // read | check | commit | template
  const [drag, setDrag] = useState(false);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState(null); // row being edited
  const [skipInvalid, setSkipInvalid] = useState(true);
  const [result, setResult] = useState(null);
  const fileRef = useRef(null);

  /* ---------------------------- actions ---------------------------- */
  const downloadTemplate = async () => {
    setBusy("template");
    try {
      const res = await API.get("/students/import/template", { responseType: "blob", timeout: 60000 });
      saveBlob(res.data, "student-import-template.xlsx");
    } catch {
      toast.error("Couldn't download the template");
    } finally {
      setBusy("");
    }
  };

  const upload = async (file) => {
    if (!file) return;
    if (!/\.(xlsx|csv)$/i.test(file.name)) return toast.error("Please choose an .xlsx or .csv file");
    if (file.size > MAX_MB * 1024 * 1024) return toast.error(`That file is larger than ${MAX_MB} MB`);
    setBusy("read");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await API.post("/students/import/validate", fd, { timeout: 120000 });
      setData(res.data);
      setStep("review");
      setFilter(res.data.summary.errors ? "error" : "all");
      setPage(1);
      setQ("");
      setDraft(null);
    } catch (err) {
      toast.error(errText(err, "Couldn't read that file"));
    } finally {
      setBusy("");
    }
  };

  const recheck = async (rows) => {
    if (!rows.length) {
      setData(null);
      setStep("upload");
      return;
    }
    setBusy("check");
    try {
      const res = await API.post("/students/import/validate", { rows: rows.map(strip) }, { timeout: 120000 });
      setData((d) => ({ ...d, rows: res.data.rows, summary: res.data.summary }));
      setDraft(null);
    } catch (err) {
      toast.error(errText(err, "Couldn't re-check the rows"));
    } finally {
      setBusy("");
    }
  };

  const saveDraft = () => recheck(data.rows.map((r) => (r.row === draft.row ? draft : r)));
  const removeRow = (row) => recheck(data.rows.filter((r) => r.row !== row));

  const commit = async () => {
    setBusy("commit");
    try {
      const res = await API.post(
        "/students/import/commit",
        { rows: data.rows.map(strip), skipInvalid, fileName: data.fileName },
        { timeout: 300000 }
      );
      setResult(res.data);
      setStep("done");
      onImported?.();
    } catch (err) {
      toast.error(errText(err, "Import failed — nothing was saved"));
    } finally {
      setBusy("");
    }
  };

  const downloadSkipped = () => {
    const lines = [["Row", "Student", "Problem"], ...result.skippedRows.map((r) => [r.row, r.name, r.issues.join("; ")])];
    saveBlob(new Blob(["\uFEFF" + lines.map((l) => l.map(csvCell).join(",")).join("\r\n")], { type: "text/csv" }), "skipped-rows.csv");
  };

  /* ---------------------------- derived ---------------------------- */
  const rows = data?.rows || [];
  const summary = data?.summary;
  const visible = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (filter === "all" || r.status === filter) &&
        (!t || `${r.firstName} ${r.lastName} ${r.admissionNumber}`.toLowerCase().includes(t))
    );
  }, [rows, filter, q]);
  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const pg = Math.min(page, pages);
  const shown = visible.slice((pg - 1) * PAGE, pg * PAGE);
  const importable = summary ? summary.total - summary.errors : 0;
  const canCommit = importable > 0 && (skipInvalid || summary.errors === 0) && !busy;

  const draftClass = classes.find((c) => c.name === draft?.className);
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const settings = data?.settings;

  /* ----------------------------- render ----------------------------- */
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-start justify-center p-3 sm:p-6 overflow-y-auto print:hidden"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div className="bg-white rounded-2xl w-full max-w-6xl shadow-xl flex flex-col max-h-[94vh]">
        {/* header + stepper */}
        <div className="px-6 pt-5 pb-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-lg">Import students</h3>
            <p className="text-xs text-slate-500">Nothing is saved until you review the preview and confirm.</p>
          </div>
          <ol className="flex items-center gap-2 text-[11px] font-semibold">
            {[["upload", "1 Upload"], ["review", "2 Review"], ["done", "3 Done"]].map(([k, label]) => (
              <li key={k} className={`px-3 py-1 rounded-full ${step === k ? "bg-orange-500 text-white" : "bg-slate-100 text-slate-500"}`}>{label}</li>
            ))}
          </ol>
          <button onClick={() => !busy && onClose()} className="text-slate-400 hover:text-slate-700" aria-label="Close">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 text-xs">
          {/* ---------------------------- STEP 1 ---------------------------- */}
          {step === "upload" && (
            <div className="grid lg:grid-cols-[1fr_320px] gap-6">
              <div
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files?.[0]); }}
                className={`rounded-2xl border-2 border-dashed p-10 text-center transition ${drag ? "border-orange-400 bg-orange-50" : "border-slate-300 bg-slate-50"}`}
              >
                <i className={`fa-solid ${busy === "read" ? "fa-spinner fa-spin" : "fa-file-excel"} text-4xl text-orange-500`} />
                <p className="text-sm font-bold mt-3">{busy === "read" ? "Reading your file…" : "Drop your Excel or CSV file here"}</p>
                <p className="text-slate-500 mt-1">.xlsx or .csv · up to {MAX_MB} MB · up to 2,000 students at a time</p>
                <button onClick={() => fileRef.current?.click()} disabled={!!busy} className={`${btnO} mt-5`}>
                  <i className="fa-solid fa-folder-open mr-1.5" />Choose file
                </button>
                <input ref={fileRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="font-bold text-sm mb-1">Start from the template</p>
                  <p className="text-slate-500 mb-3">Has dropdowns for your classes, streams{" "}and dorms, plus instructions and an example sheet.</p>
                  <button onClick={downloadTemplate} disabled={!!busy} className={btn}>
                    <i className="fa-solid fa-download text-orange-500 mr-1.5" />{busy === "template" ? "Preparing…" : "Download template"}
                  </button>
                </div>
                <div className="rounded-xl border border-slate-200 p-4 space-y-1.5 text-slate-600">
                  <p className="font-bold text-sm text-slate-800">What gets checked</p>
                  <p><i className="fa-solid fa-check text-emerald-500 mr-1.5" />Classes, streams, dorms and gender rules</p>
                  <p><i className="fa-solid fa-check text-emerald-500 mr-1.5" />Duplicate admission numbers and students</p>
                  <p><i className="fa-solid fa-check text-emerald-500 mr-1.5" />Dates (05/03/2013 is read day-first)</p>
                  <p><i className="fa-solid fa-check text-emerald-500 mr-1.5" />Kenyan phone numbers → +254…</p>
                  <p><i className="fa-solid fa-check text-emerald-500 mr-1.5" />Class capacity</p>
                  <p><i className="fa-solid fa-check text-emerald-500 mr-1.5" />Leave Admission No blank to auto-number</p>
                </div>
              </div>
            </div>
          )}

          {/* ---------------------------- STEP 2 ---------------------------- */}
          {step === "review" && summary && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm">
                  <i className="fa-solid fa-file-excel text-emerald-600 mr-1.5" />
                  <b>{data.fileName || "Edited rows"}</b>
                  {data.headers && <span className="text-slate-500"> · sheet “{data.headers.sheet}”, headings on row {data.headers.headerRow}</span>}
                </p>
                <button onClick={() => { setData(null); setStep("upload"); }} className={`${btn} ml-auto`}>
                  <i className="fa-solid fa-arrow-rotate-left mr-1.5" />Choose another file
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <Stat label="Rows found" value={summary.total} onClick={() => { setFilter("all"); setPage(1); }} active={filter === "all"} />
                <Stat label="Ready" value={summary.ok} tone="text-emerald-600" onClick={() => { setFilter("ok"); setPage(1); }} active={filter === "ok"} />
                <Stat label="Need a look" value={summary.warnings} tone="text-amber-600" hint="Will still import" onClick={() => { setFilter("warning"); setPage(1); }} active={filter === "warning"} />
                <Stat label="Errors" value={summary.errors} tone="text-red-600" hint="Will be skipped" onClick={() => { setFilter("error"); setPage(1); }} active={filter === "error"} />
                <Stat label="Auto numbers" value={summary.autoAdmission} hint={summary.nextAdmissionNumber ? `starting ${summary.nextAdmissionNumber}` : undefined} />
              </div>

              {/* notices */}
              <div className="space-y-2">
                {summary.unknownClasses.length > 0 && (
                  <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg px-4 py-2.5">
                    <i className="fa-solid fa-circle-xmark mr-1.5" />
                    These classes don't exist yet: <b>{summary.unknownClasses.join(", ")}</b>. Create them under Classes, or correct the names below.
                  </div>
                )}
                {summary.capacityWarnings.map((w) => (
                  <div key={w.name} className="bg-amber-50 border border-amber-200 text-amber-800 rounded-lg px-4 py-2.5">
                    <i className="fa-solid fa-triangle-exclamation mr-1.5" />
                    <b>{w.name}</b> would reach {w.current + w.incoming} students (capacity {w.capacity}).
                  </div>
                ))}
                {settings?.genderMode !== "askEachTime" && (
                  <div className="bg-slate-50 border border-slate-200 text-slate-600 rounded-lg px-4 py-2.5">
                    <i className="fa-solid fa-circle-info mr-1.5" />This school admits {settings.genderMode === "allMale" ? "boys" : "girls"} only, so gender is set automatically.
                  </div>
                )}
              </div>

              {/* what we understood */}
              {data.headers && (
                <details className="rounded-xl border border-slate-200 p-3">
                  <summary className="cursor-pointer font-semibold">
                    Columns understood ({data.headers.recognised.length}){data.headers.ignored.length ? ` · ${data.headers.ignored.length} ignored` : ""}
                  </summary>
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {data.headers.recognised.map((c) => (
                      <span key={c.field} className="px-2 py-1 rounded-full bg-emerald-50 text-emerald-700">
                        {c.header} <span className="text-emerald-400">→ {c.label}</span>
                      </span>
                    ))}
                    {data.headers.ignored.map((h) => (
                      <span key={h} className="px-2 py-1 rounded-full bg-slate-100 text-slate-500" title="Not used by the import">{h} · ignored</span>
                    ))}
                  </div>
                </details>
              )}

              {/* by class */}
              {summary.byClass.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-500 mr-1">Importing {importable}:</span>
                  {summary.byClass.map((c) => (
                    <span key={c.name} className="px-2 py-1 rounded-full bg-orange-50 text-orange-700 font-semibold">{c.name} · {c.count}</span>
                  ))}
                  <span className="text-slate-400 ml-2">{summary.male} boys · {summary.female} girls</span>
                </div>
              )}

              {/* toolbar */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
                  <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search in this file…" className={`${inp} pl-9`} />
                </div>
                <span className="text-slate-500">{busy === "check" ? "Re-checking…" : `${visible.length} row${visible.length === 1 ? "" : "s"}`}</span>
              </div>

              {/* preview table */}
              <div className="rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2.5 w-10">Row</th>
                      <th className="px-3 py-2.5 w-8" />
                      <th className="px-3 py-2.5">Adm no.</th>
                      <th className="px-3 py-2.5">Student</th>
                      <th className="px-3 py-2.5">Gender</th>
                      <th className="px-3 py-2.5">Born</th>
                      <th className="px-3 py-2.5">Class</th>
                      {settings?.dormMode !== "none" && <th className="px-3 py-2.5">Dorm</th>}
                      <th className="px-3 py-2.5">Guardian</th>
                      <th className="px-3 py-2.5">Issues</th>
                      <th className="px-3 py-2.5 text-right">Fix</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shown.length === 0 && (
                      <tr><td colSpan={11} className="py-10 text-center text-slate-400">No rows match.</td></tr>
                    )}
                    {shown.map((r) => (
                      <Fragment key={r.row}>
                        <tr className={r.status === "error" ? "bg-red-50/40" : r.status === "warning" ? "bg-amber-50/30" : ""}>
                          <td className="px-3 py-2 text-slate-400">{r.row}</td>
                          <td className="px-3 py-2">{STATUS_ICON[r.status]}</td>
                          <td className="px-3 py-2 font-mono">
                            {r.admissionNumber || <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 font-sans text-[10px] font-semibold">Auto</span>}
                          </td>
                          <td className="px-3 py-2 font-semibold">{r.firstName} {r.lastName}</td>
                          <td className="px-3 py-2 capitalize">{r.gender || "—"}</td>
                          <td className="px-3 py-2">{r.dateOfBirth || "—"}</td>
                          <td className="px-3 py-2">{r.className || "—"}{r.stream ? ` ${r.stream}` : ""}</td>
                          {settings?.dormMode !== "none" && <td className="px-3 py-2">{r.dorm || "—"}</td>}
                          <td className="px-3 py-2">
                            {r.guardianName || r.guardianPhone ? (
                              <>
                                <span className="font-medium">{r.guardianName || "—"}</span>
                                <span className="block text-[10px] text-slate-400">{r.guardianPhone}</span>
                              </>
                            ) : "—"}
                          </td>
                          <td className="px-3 py-2 whitespace-normal min-w-[240px]">
                            {r.issues.length === 0 ? <span className="text-slate-300">—</span> : (
                              <ul className="space-y-0.5">
                                {r.issues.map((i, k) => (
                                  <li key={k} className={i.level === "error" ? "text-red-600" : "text-amber-700"}>{i.message}</li>
                                ))}
                              </ul>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right space-x-3">
                            <button onClick={() => setDraft(draft?.row === r.row ? null : { ...r })} title="Edit this row" className="text-slate-400 hover:text-orange-600">
                              <i className="fa-solid fa-pen-to-square" />
                            </button>
                            <button onClick={() => removeRow(r.row)} disabled={!!busy} title="Remove this row from the import" className="text-slate-400 hover:text-red-600">
                              <i className="fa-solid fa-trash" />
                            </button>
                          </td>
                        </tr>

                        {draft?.row === r.row && (
                          <tr className="bg-orange-50/40">
                            <td colSpan={11} className="px-4 py-4">
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                <div><label className={lbl}>Admission no. (blank = auto)</label><input value={draft.admissionNumber} onChange={set("admissionNumber")} className={inp} /></div>
                                <div><label className={lbl}>First name</label><input value={draft.firstName} onChange={set("firstName")} className={inp} /></div>
                                <div><label className={lbl}>Last name</label><input value={draft.lastName} onChange={set("lastName")} className={inp} /></div>
                                <div>
                                  <label className={lbl}>Gender</label>
                                  <select value={draft.gender} onChange={set("gender")} className={inp}>
                                    <option value="">—</option><option value="male">Male</option><option value="female">Female</option>
                                  </select>
                                </div>
                                <div><label className={lbl}>Date of birth</label><input type="date" value={/^\d{4}-\d{2}-\d{2}$/.test(draft.dateOfBirth) ? draft.dateOfBirth : ""} onChange={set("dateOfBirth")} className={inp} /></div>
                                <div>
                                  <label className={lbl}>Class</label>
                                  <select value={draft.className} onChange={(e) => setDraft((d) => ({ ...d, className: e.target.value, stream: "" }))} className={inp}>
                                    <option value="">Select…</option>
                                    {draft.className && !draftClass && <option value={draft.className}>{draft.className} (not found)</option>}
                                    {classes.map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
                                  </select>
                                </div>
                                <div>
                                  <label className={lbl}>Stream</label>
                                  <select value={draft.stream} onChange={set("stream")} className={inp} disabled={!streamNames(draftClass).length}>
                                    <option value="">{streamNames(draftClass).length ? "Select…" : "No streams"}</option>
                                    {streamNames(draftClass).map((s) => <option key={s}>{s}</option>)}
                                  </select>
                                </div>
                                {settings?.dormMode === "multiple" && (
                                  <div><label className={lbl}>Dorm</label><input value={draft.dorm} onChange={set("dorm")} className={inp} /></div>
                                )}
                                <div><label className={lbl}>Guardian name</label><input value={draft.guardianName} onChange={set("guardianName")} className={inp} /></div>
                                <div><label className={lbl}>Guardian phone</label><input value={draft.guardianPhone} onChange={set("guardianPhone")} className={inp} /></div>
                                <div><label className={lbl}>Guardian email</label><input value={draft.guardianEmail} onChange={set("guardianEmail")} className={inp} /></div>
                              </div>
                              <div className="flex justify-end gap-2 mt-3">
                                <button onClick={() => setDraft(null)} className={btn}>Cancel</button>
                                <button onClick={saveDraft} disabled={!!busy} className={btnO}>{busy === "check" ? "Checking…" : "Save & re-check"}</button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-slate-500">
                <span>Showing {visible.length ? (pg - 1) * PAGE + 1 : 0}–{Math.min(pg * PAGE, visible.length)} of {visible.length}</span>
                <div className="flex items-center gap-2">
                  <button className={btn} disabled={pg <= 1} onClick={() => setPage(pg - 1)}>Prev</button>
                  <span>Page {pg} / {pages}</span>
                  <button className={btn} disabled={pg >= pages} onClick={() => setPage(pg + 1)}>Next</button>
                </div>
              </div>
            </div>
          )}

          {/* ---------------------------- STEP 3 ---------------------------- */}
          {step === "done" && result && (
            <div className="max-w-2xl mx-auto text-center py-6 space-y-5">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto text-3xl">
                <i className="fa-solid fa-circle-check" />
              </div>
              <div>
                <h4 className="text-xl font-bold">{result.message}</h4>
                <p className="text-slate-500 mt-1">
                  {result.skipped > 0 ? `${result.skipped} row${result.skipped === 1 ? " was" : "s were"} skipped because of errors.` : "Every row was imported."}
                </p>
              </div>
              <div className="text-left rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {result.created.slice(0, 50).map((c) => (
                  <div key={c.admissionNumber} className="flex justify-between px-4 py-2">
                    <span><b className="font-mono">{c.admissionNumber}</b> &nbsp;{c.name}</span>
                    <span className="text-slate-500">{c.className}</span>
                  </div>
                ))}
                {result.created.length > 50 && <p className="px-4 py-2 text-slate-400">…and {result.created.length - 50} more</p>}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {result.skipped > 0 && (
                  <button onClick={downloadSkipped} className={btn}><i className="fa-solid fa-file-csv text-orange-500 mr-1.5" />Download skipped rows</button>
                )}
                <button onClick={() => { setResult(null); setData(null); setStep("upload"); }} className={btn}>Import another file</button>
                <button onClick={onClose} className={btnO}>Done</button>
              </div>
            </div>
          )}
        </div>

        {/* footer (review only) */}
        {step === "review" && summary && (
          <div className="px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-b-2xl">
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" className="accent-orange-500" checked={skipInvalid} onChange={(e) => setSkipInvalid(e.target.checked)} />
              Skip rows with errors and import the rest
              {!skipInvalid && summary.errors > 0 && <span className="text-red-600 font-semibold">· fix or remove {summary.errors} row{summary.errors === 1 ? "" : "s"} first</span>}
            </label>
            <div className="flex items-center gap-2">
              <button onClick={() => !busy && onClose()} className={btn}>Cancel</button>
              <button onClick={commit} disabled={!canCommit} className={btnO}>
                {busy === "commit" ? "Importing…" : `Import ${importable} student${importable === 1 ? "" : "s"}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
