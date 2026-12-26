// src/components/admin/student/GuardianImportModal.jsx
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const btn = "px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 hover:bg-slate-50 disabled:opacity-50";
const primary = "px-4 py-2 rounded-lg text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-50";
const TONE = { add: "text-emerald-700", update: "text-blue-600", error: "text-red-600" };

const downloadTemplate = () => {
  const csv = "\uFEFFAdm No,Relationship,Name,Phone,Email\r\n";
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "guardian-template.csv";
  a.click();
  URL.revokeObjectURL(url);
};

export default function GuardianImportModal({ onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [createLogins, setCreateLogins] = useState(false);
  const [result, setResult] = useState(null);
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [busy, setBusy] = useState(false);

  const send = async (commit) => {
    const body = new FormData();
    body.append("file", file);
    body.append("commit", String(commit));
    body.append("createLogins", String(createLogins));
    setBusy(true);
    try {
      const res = await API.post("/students/guardians/import", body, { timeout: 120000 });
      setResult(res.data);
      if (commit) {
        toast.success("Guardians imported");
        onImported?.();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Import failed");
    } finally {
      setBusy(false);
    }
  };

  const rows = result?.rows || [];
  const count = (a) => rows.filter((r) => r.action === a).length;
  const ready = count("add") + count("update");
  const listed = errorsOnly ? rows.filter((r) => r.action === "error") : rows;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
      <div className="bg-white rounded-xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl">
        <div className="p-5 border-b border-slate-200 flex justify-between items-start">
          <div>
            <h3 className="text-lg font-bold">Import guardians</h3>
            <p className="text-xs text-slate-500">One row per guardian, matched by admission number.</p>
          </div>
          <button onClick={onClose} disabled={busy} aria-label="Close" className="text-slate-400 hover:text-black">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 text-xs">
          <button className={btn} onClick={downloadTemplate}>Download template</button>
          <input
            type="file"
            accept=".xlsx,.csv"
            disabled={busy}
            onChange={(e) => { setFile(e.target.files[0] || null); setResult(null); setErrorsOnly(false); }}
            className="block w-full text-xs border border-slate-300 rounded-lg p-2"
          />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={createLogins} onChange={(e) => setCreateLogins(e.target.checked)} />
            Create parent logins (the same phone links siblings)
          </label>

          {result && (
            <>
              <div className="flex flex-wrap items-center gap-3 font-semibold border-t border-slate-200 pt-3">
                <span className={TONE.add}>{count("add")} {result.committed ? "added" : "to add"}</span>
                <span className={TONE.update}>{count("update")} {result.committed ? "updated" : "to update"}</span>
                <span className={TONE.error}>{count("error")} with errors</span>
                {count("error") > 0 && (
                  <button className="ml-auto underline" onClick={() => setErrorsOnly(!errorsOnly)}>
                    {errorsOnly ? "Show all" : "Errors only"}
                  </button>
                )}
              </div>

              {result.warnings.length > 0 && (
                <ul className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-800 space-y-0.5">
                  {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              )}

              {!rows.length && <p className="text-slate-400">No guardian rows found in this file.</p>}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg empty:hidden">
                {listed.slice(0, 200).map((r) => (
                  <div key={r.row} className="flex justify-between gap-3 px-3 py-2">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{r.name || "No name"}</p>
                      <p className="text-slate-500">Row {r.row} · {r.admissionNumber} {r.relationship}</p>
                    </div>
                    <span className={`text-right capitalize ${TONE[r.action]}`}>{r.message || r.action}</span>
                  </div>
                ))}
              </div>
              {listed.length > 200 && <p className="text-slate-500">Showing the first 200 of {listed.length} rows.</p>}
            </>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
          <button className={btn} onClick={onClose} disabled={busy}>{result?.committed ? "Done" : "Cancel"}</button>
          {!result?.committed && (
            <>
              <button className={btn} disabled={!file || busy} onClick={() => send(false)}>
                {busy ? "Working…" : "Check file"}
              </button>
              <button className={primary} disabled={!ready || busy} onClick={() => send(true)}>
                Import {ready || ""}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
