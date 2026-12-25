// src/components/admin/student/StudentImportModal.jsx
import { Fragment, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import MoreFields from "./MoreFields";

const PAGE = 25;
const MAX_MB = 5;
const FIELD_KEYS = [
  "admissionNumber", "firstName", "lastName", "gender", "dateOfBirth", "className", "stream", "dorm",
  "guardianName", "guardianRelationship", "guardianPhone", "guardianEmail",
  "guardian2Name", "guardian2Relationship", "guardian2Phone",
];
const MORE = [
  ["dorm", "Dorm"], ["guardianRelationship", "Relationship"], ["guardianEmail", "Guardian email"],
  ["guardian2Name", "Guardian 2 name"], ["guardian2Relationship", "Guardian 2 relationship"], ["guardian2Phone", "Guardian 2 phone"],
];

const btn = "text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 bg-white disabled:opacity-40";
const btnO = "text-xs font-bold px-4 py-2 rounded-lg bg-orange-500 text-white disabled:opacity-40";
const pill = (on) => `text-xs font-semibold px-3 py-1.5 rounded-lg border ${on ? "bg-orange-500 border-orange-500 text-white" : "bg-white border-slate-200 text-slate-600"}`;

const streamNames = (c) => (c?.streams || []).map((s) => (typeof s === "string" ? s : s.name));
const strip = (r) => ({ row: r.row, fullName: "", ...Object.fromEntries(FIELD_KEYS.map((k) => [k, r[k] ?? ""])) });
const errText = (err, fallback) => err?.response?.data?.message || fallback;
const saveBlob = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

function Cell({ row, field, onChange, width = "w-36", type = "text", placeholder }) {
  const issue = row.issues.find((i) => i.field === field);
  const tone = !issue ? "border-slate-200" : issue.level === "error" ? "border-red-500 bg-red-50" : "border-amber-400 bg-amber-50";
  return (
    <input type={type} value={row[field] || ""} placeholder={placeholder} title={issue?.message} aria-label={field}
      onChange={(e) => onChange(row.row, { [field]: e.target.value })}
      className={`${width} border rounded-lg px-2 py-1.5 text-xs ${tone}`} />
  );
}

export default function StudentImportModal({ classes, onClose, onImported }) {
  const [data, setData] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState("");
  const [dirty, setDirty] = useState(false);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState({});
  const [expanded, setExpanded] = useState(null);
  const [bulk, setBulk] = useState({ className: "", stream: "" });
  const [confirming, setConfirming] = useState(false);
  const [extra, setExtra] = useState([]);
  const [report, setReport] = useState(null);
  const [pasted, setPasted] = useState("");
  const fileRef = useRef(null);
  const updateRef = useRef(null);
  const source = useRef(null);

  // turns cells copied from a spreadsheet into a CSV file, so no file picker is needed
  const pastedFile = () => {
    const lines = pasted.split(/\r?\n/).filter((line) => line.trim());
    const csv = pasted.includes("\t")
      ? lines.map((line) => line.split("\t").map((c) => `"${c.replace(/"/g, '""')}"`).join(","))
      : lines;
    return new File([csv.join("\n")], "pasted.csv", { type: "text/csv" });
  };

  const reset = () => { setData(null); setResult(null); setReport(null); setDirty(false); setPicked({}); setFilter("all"); setQ(""); setPage(1); };

  const run = async (name, work, fallback) => {
    setBusy(name);
    try { await work(); } catch (err) { toast.error(errText(err, fallback)); } finally { setBusy(""); }
  };

  // handles its own errors, so a failure here never reads as a failed student import
  const applyDetails = async (file, map) => {
    const form = new FormData();
    form.append("file", file);
    form.append("fields", extra.join(","));
    if (map) form.append("map", JSON.stringify(map));
    try {
      const res = await API.post("/students/import/details", form, { timeout: 300000 });
      setReport(res.data);
      toast.success(`Details added for ${res.data.updated} learner(s)`);
      if (!map) onImported?.();
    } catch (err) {
      toast.error(errText(err, "Details were not imported"));
    }
  };

  const headers = () => run("headers", async () => {
    const res = await API.get("/students/import/details/template", { params: { fields: extra.join(",") }, responseType: "blob" });
    saveBlob(res.data, "students-with-details.csv");
  }, "Couldn't download the file");

  const template = () => run("template", async () => {
    const res = await API.get("/students/import/template", { responseType: "blob", timeout: 60000 });
    saveBlob(res.data, "student-import-template.xlsx");
  }, "Couldn't download the template");

  const upload = (file) => {
    if (!file) return;
    if (!/\.(xlsx|csv)$/i.test(file.name)) return toast.error("Choose an .xlsx or .csv file");
    if (file.size > MAX_MB * 1024 * 1024) return toast.error(`That file is larger than ${MAX_MB} MB`);
    run("read", async () => {
      const form = new FormData();
      form.append("file", file);
      const res = await API.post("/students/import/validate", form, { timeout: 120000 });
      reset();
      source.current = file;
      setData(res.data);
    }, "Couldn't read that file");
  };

  const recheck = (rows) => {
    if (!rows.length) return reset();
    run("check", async () => {
      const res = await API.post("/students/import/validate", { rows: rows.map(strip) }, { timeout: 120000 });
      setData((d) => ({ ...d, rows: res.data.rows, summary: res.data.summary }));
      setDirty(false);
    }, "Couldn't check the rows");
  };

  const edit = (rowNo, change) => {
    setData((d) => ({ ...d, rows: d.rows.map((r) => (r.row === rowNo ? { ...r, ...change } : r)) }));
    setDirty(true);
  };

  const commit = () => run("commit", async () => {
    const res = await API.post("/students/import/commit",
      { rows: data.rows.map(strip), skipInvalid: true, fileName: data.fileName }, { timeout: 300000 });
    setConfirming(false);
    setResult(res.data);
    if (extra.length) {
      await applyDetails(source.current, Object.fromEntries(res.data.created.map((c) => [c.row, c.admissionNumber])));
    }
    onImported?.();
  }, "Import failed. Nothing was saved");

  const rows = data?.rows || [];
  const summary = data?.summary;
  const visible = rows.filter((r) =>
    (filter === "all" || r.status === filter) &&
    `${r.firstName} ${r.lastName} ${r.admissionNumber}`.toLowerCase().includes(q.toLowerCase()));
  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const pg = Math.min(page, pages);
  const shown = visible.slice((pg - 1) * PAGE, pg * PAGE);
  const chosen = rows.filter((r) => picked[r.row]).length;
  const importable = summary ? summary.total - summary.errors : 0;
  const bulkStreams = streamNames(classes.find((c) => c.name === bulk.className));

  const applyBulk = () => {
    const next = rows.map((r) => (!chosen || picked[r.row] ? { ...r, ...bulk } : r));
    setData((d) => ({ ...d, rows: next }));
    recheck(next);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center sm:p-4 print:hidden">
      <div className="bg-white w-full max-w-6xl h-[95vh] flex flex-col rounded-t-2xl sm:rounded-2xl">
        <div className="flex justify-between gap-3 p-4 border-b border-slate-200">
          <div>
            <h3 className="font-bold text-lg">Import students</h3>
            <p className="text-xs text-slate-500">Nothing is saved until you confirm.</p>
          </div>
          <button onClick={() => !busy && onClose()} aria-label="Close" className="text-slate-400"><i className="fa-solid fa-xmark text-xl" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 text-xs space-y-4">
          {!data && !result && (
            <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files?.[0]); }}
              className="border-2 border-dashed border-slate-300 bg-slate-50 rounded-2xl p-10 text-center space-y-3">
              <i className={`fa-solid ${busy === "read" ? "fa-spinner fa-spin" : "fa-file-excel"} text-4xl text-orange-500`} />
              <p className="text-sm font-bold">{busy === "read" ? "Reading your file…" : "Choose an Excel or CSV file"}</p>
              <p className="text-slate-500">Up to {MAX_MB} MB and 2,000 students</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button className={btnO} disabled={!!busy} onClick={() => fileRef.current?.click()}>Choose file</button>
                <button className={btn} disabled={!!busy} onClick={template}>Download template</button>
              </div>
              <input ref={fileRef} type="file" accept=".xlsx,.csv" className="hidden"
                onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
          )}

          {!result && <MoreFields value={extra} onChange={setExtra} />}

          {!data && !result && extra.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button className={btn} disabled={!!busy} onClick={headers}>Download file with these columns</button>
              <button className={btnO} disabled={!!busy} onClick={() => updateRef.current?.click()}>
                {busy === "details" ? "Adding…" : "Add details to existing learners"}
              </button>
              <input ref={updateRef} type="file" accept=".xlsx,.csv" className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) run("details", () => applyDetails(file), "Details were not imported");
                }} />
            </div>
          )}

          {!data && !result && (
            <div className="space-y-2">
              <p className="font-bold">Or paste from your spreadsheet (include the heading row)</p>
              <textarea rows={5} value={pasted} onChange={(e) => setPasted(e.target.value)}
                className="w-full border border-slate-300 rounded-lg p-2 text-xs" />
              <div className="flex flex-wrap gap-2">
                <button className={btnO} disabled={!pasted.trim() || !!busy} onClick={() => upload(pastedFile())}>
                  Import as new students
                </button>
                {extra.length > 0 && (
                  <button className={btn} disabled={!pasted.trim() || !!busy}
                    onClick={() => run("details", () => applyDetails(pastedFile()), "Details were not imported")}>
                    Add pasted details to existing learners
                  </button>
                )}
              </div>
            </div>
          )}

          {report && (
            <div className="border border-slate-200 rounded-xl p-3">
              <p className="font-bold">Details added for {report.updated} learner(s)</p>
              {report.errors.map((e) => (
                <p key={e.row} className="text-red-600">Row {e.row} ({e.admissionNumber}): {e.message}</p>
              ))}
            </div>
          )}

          {data && !result && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <b className="mr-auto text-sm">{data.fileName || "Your file"}</b>
                <button className={btn} onClick={reset}>Choose another file</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {[["all", "All", summary.total], ["ok", "Ready", summary.ok], ["warning", "Need a look", summary.warnings], ["error", "Errors", summary.errors]].map(([key, label, n]) => (
                  <button key={key} className={pill(filter === key)} onClick={() => { setFilter(key); setPage(1); }}>{label} · {n}</button>
                ))}
              </div>

              {summary.unknownClasses.length > 0 && (
                <p className="bg-red-50 text-red-800 rounded-lg p-3">These classes don’t exist: <b>{summary.unknownClasses.join(", ")}</b>. Set the right class below.</p>
              )}
              {summary.capacityWarnings.map((w) => (
                <p key={w.name} className="bg-amber-50 text-amber-800 rounded-lg p-3"><b>{w.name}</b> would reach {w.current + w.incoming} students (capacity {w.capacity}).</p>
              ))}
              {data.headers?.ignored.length > 0 && (
                <p className="text-slate-500">
                  {extra.length ? "Columns not in the main import (chosen details are added afterwards): " : "Columns not used: "}
                  {data.headers.ignored.join(", ")}
                </p>
              )}

              <div className="border border-slate-200 rounded-2xl p-3 space-y-2">
                <p className="font-bold text-sm">Set class and stream for {chosen ? `${chosen} selected rows` : "all rows"}</p>
                <div className="flex flex-wrap gap-2">
                  {classes.map((c) => <button key={c._id} className={pill(bulk.className === c.name)} onClick={() => setBulk({ className: c.name, stream: "" })}>{c.name}</button>)}
                </div>
                {bulkStreams.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {bulkStreams.map((s) => <button key={s} className={pill(bulk.stream === s)} onClick={() => setBulk((b) => ({ ...b, stream: s }))}>{s}</button>)}
                  </div>
                )}
                <button className={btnO} disabled={!bulk.className || (bulkStreams.length > 0 && !bulk.stream) || !!busy} onClick={applyBulk}>Apply</button>
              </div>

              <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search name or admission number"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs" />

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="p-2">
                        <input type="checkbox" aria-label="Select all shown" onChange={(e) => setPicked((p) => ({ ...p, ...Object.fromEntries(visible.map((r) => [r.row, e.target.checked])) }))} />
                      </th>
                      {["Adm no", "First name", "Last name", "Gender", "Born", "Class", "Guardian", "Phone", ""].map((h) => <th key={h} className="p-2">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shown.map((r) => {
                      const cls = classes.find((c) => c.name === r.className);
                      const bad = r.issues.some((i) => ["className", "stream"].includes(i.field) && i.level === "error");
                      return (
                        <Fragment key={r.row}>
                          <tr className="align-top">
                            <td className="p-2"><input type="checkbox" aria-label={`Select row ${r.row}`} checked={!!picked[r.row]} onChange={(e) => setPicked((p) => ({ ...p, [r.row]: e.target.checked }))} /></td>
                            <td className="p-2"><Cell row={r} field="admissionNumber" onChange={edit} width="w-20" placeholder="Auto" /></td>
                            <td className="p-2"><Cell row={r} field="firstName" onChange={edit} /></td>
                            <td className="p-2"><Cell row={r} field="lastName" onChange={edit} /></td>
                            <td className="p-2">
                              {[["male", "M"], ["female", "F"]].map(([value, label]) => (
                                <button key={value} className={`${pill(r.gender === value)} mr-1`} onClick={() => edit(r.row, { gender: value })}>{label}</button>
                              ))}
                            </td>
                            <td className="p-2"><Cell row={r} field="dateOfBirth" onChange={edit} width="w-28" placeholder="YYYY-MM-DD" /></td>
                            <td className="p-2">
                              <button className={`${btn} ${bad ? "border-red-500 bg-red-50" : ""}`} onClick={() => setExpanded(expanded === r.row ? null : r.row)}>
                                {r.className || "Choose"} {r.stream}
                              </button>
                            </td>
                            <td className="p-2"><Cell row={r} field="guardianName" onChange={edit} /></td>
                            <td className="p-2"><Cell row={r} field="guardianPhone" onChange={edit} width="w-32" /></td>
                            <td className="p-2">
                              <button className="text-orange-600 font-semibold mr-3" onClick={() => setExpanded(expanded === r.row ? null : r.row)}>More</button>
                              <button className="text-red-600 font-semibold" disabled={!!busy} onClick={() => recheck(rows.filter((x) => x.row !== r.row))}>Remove</button>
                            </td>
                          </tr>
                          {(r.issues.length > 0 || expanded === r.row) && (
                            <tr>
                              <td />
                              <td colSpan={9} className="p-2 space-y-2 whitespace-normal">
                                {r.issues.map((i, k) => <p key={k} className={i.level === "error" ? "text-red-600" : "text-amber-700"}>{i.message}</p>)}
                                {expanded === r.row && (
                                  <>
                                    <div className="flex flex-wrap gap-2">
                                      {classes.map((c) => <button key={c._id} className={pill(r.className === c.name)} onClick={() => edit(r.row, { className: c.name, stream: "" })}>{c.name}</button>)}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      {streamNames(cls).map((s) => <button key={s} className={pill(r.stream === s)} onClick={() => edit(r.row, { stream: s })}>{s}</button>)}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      {MORE.map(([key, label]) => (
                                        <label key={key} className="text-slate-500">{label}<br /><Cell row={r} field={key} onChange={edit} width="w-44" /></label>
                                      ))}
                                    </div>
                                  </>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                    {!shown.length && <tr><td colSpan={10} className="p-6 text-center text-slate-400">No rows match.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end items-center gap-2">
                <button className={btn} disabled={pg <= 1} onClick={() => setPage(pg - 1)}>Prev</button>
                <span>Page {pg} of {pages}</span>
                <button className={btn} disabled={pg >= pages} onClick={() => setPage(pg + 1)}>Next</button>
              </div>
            </>
          )}

          {result && (
            <div className="max-w-xl mx-auto text-center space-y-3 py-6">
              <i className="fa-solid fa-circle-check text-5xl text-emerald-500" />
              <h4 className="text-lg font-bold">{result.message}</h4>
              <div className="text-left border border-slate-200 rounded-xl divide-y divide-slate-100">
                {result.created.slice(0, 50).map((c) => (
                  <p key={c.admissionNumber} className="px-3 py-2"><b>{c.admissionNumber}</b> {c.name}</p>
                ))}
              </div>
              {result.skipped > 0 && <p className="text-red-600">{result.skipped} rows with errors were skipped.</p>}
              {busy === "commit" && <p className="text-slate-500">Adding the extra details…</p>}
              <button className={`${btn} mr-2`} disabled={!!busy} onClick={() => { setPasted(""); reset(); }}>Import another file</button>
              <button className={btnO} disabled={!!busy} onClick={onClose}>Done</button>
            </div>
          )}
        </div>

        {data && !result && (
          <div className="p-3 border-t border-slate-200 flex justify-end gap-2">
            {dirty
              ? <button className={btnO} disabled={!!busy} onClick={() => recheck(rows)}>{busy === "check" ? "Checking…" : "Check my changes"}</button>
              : <button className={btnO} disabled={!importable || !!busy} onClick={() => setConfirming(true)}>{busy === "check" ? "Checking…" : `Review and import ${importable}`}</button>}
          </div>
        )}
      </div>

      {confirming && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 w-full max-w-sm space-y-3 text-sm">
            <h4 className="font-bold">Import {importable} students?</h4>
            {summary.byClass.map((c) => <p key={c.name} className="flex justify-between"><span>{c.name}</span><b>{c.count}</b></p>)}
            {summary.errors > 0 && <p className="text-red-600 text-xs">{summary.errors} rows with errors will be skipped.</p>}
            <p className="text-xs text-slate-500">Importing may also bill these students their fees.</p>
            <div className="flex justify-end gap-2">
              <button className={btn} disabled={!!busy} onClick={() => setConfirming(false)}>Back</button>
              <button className={btnO} disabled={!!busy} onClick={commit}>{busy === "commit" ? "Importing…" : "Yes, import"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
