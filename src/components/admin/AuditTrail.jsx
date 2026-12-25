// src/components/admin/AuditTrail.jsx — shared by Settings → Activity log and Fees → Audit
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import ExportPreview from "../ExportPreview";

const field = "px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs";
const TONE = { high: "border-l-red-500 bg-red-50", medium: "border-l-amber-400 bg-white", low: "border-l-slate-200 bg-white" };
const nice = (s = "") => s.charAt(0) + s.slice(1).replace(/_/g, " ").toLowerCase();
const show = (v) => (v && typeof v === "object" ? JSON.stringify(v) : String(v ?? "—"));
const EMPTY = { q: "", student: "", actor: "", risk: "", from: "", to: "" };
const on = "!border-orange-500 !bg-orange-50";

export default function AuditTrail({ scope }) {
  const url = scope === "fees" ? "/fees/audit-logs" : "/settings/audit-logs";
  const [f, setF] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const [exportRows, setExportRows] = useState(null);
  const [preparing, setPreparing] = useState(false);
  const patch = (change) => { setF((x) => ({ ...x, ...change })); setPage(1); };
  const set = (k) => (e) => patch({ [k]: e.target.value });
  const params = { ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), hideLogins: "1" };
  const query = JSON.stringify(params);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      API.get(url, { params: { ...JSON.parse(query), page } })
        .then((r) => alive && setData(r.data))
        .catch((err) => alive && toast.error(err.response?.data?.message || "Failed to load the audit log"));
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [url, query, page]);

  useEffect(() => { setExportRows(null); }, [url, query]);

  const prepare = async () => {
    setPreparing(true);
    try {
      const r = await API.get(url, { params: { ...params, limit: 500 } });
      setExportRows(r.data.logs.map((l) => [new Date(l.at).toLocaleString("en-GB"), l.actorName || "—", nice(l.action), l.risk, l.student || "—", l.amount ?? "—", l.reason || "—"]));
    } catch {
      toast.error("Couldn't prepare the download");
    } finally {
      setPreparing(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {[["", "All"], ["high", "🔴 High risk"], ["medium", "🟠 Medium"], ["low", "⚪ Low"]].map(([k, l]) => (
          <button type="button" key={k} onClick={() => patch({ risk: k })} className={`${field} font-semibold ${f.risk === k ? on : ""}`}>{l}</button>
        ))}
        <span className="ml-auto">
          {exportRows
            ? <ExportPreview title="Audit log" columns={["When", "Who", "Action", "Risk", "Student", "Amount", "Reason"]} rows={exportRows} />
            : <button type="button" onClick={prepare} disabled={preparing} className={field}>{preparing ? "Preparing…" : "Prepare download"}</button>}
        </span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <input value={f.q} onChange={set("q")} placeholder="Action or staff" className={field} />
        <input value={f.student} onChange={set("student")} placeholder="Student or adm. no." className={field} />
        <input type="date" aria-label="From" value={f.from} onChange={set("from")} className={field} />
        <input type="date" aria-label="To" value={f.to} onChange={set("to")} className={field} />
      </div>
      <div className="flex flex-wrap gap-2">
        {["", ...(data?.actors || [])].map((name) => (
          <button type="button" key={name} onClick={() => patch({ actor: name })} className={`${field} ${f.actor === name ? on : ""}`}>{name || "All staff"}</button>
        ))}
      </div>

      {!data && <p className="p-6 text-center text-xs text-slate-400">Loading…</p>}
      {data?.logs.length === 0 && <p className="p-6 text-center text-xs text-slate-400">No activity found.</p>}
      {data?.logs.map((l) => (
        <div key={l.id} className={`rounded-lg border border-slate-200 border-l-4 text-xs ${TONE[l.risk]}`}>
          <button type="button" onClick={() => setOpen(open === l.id ? null : l.id)} className="w-full text-left p-3">
            <span className="flex justify-between gap-2">
              <b>{nice(l.action)}{l.backdated && <span className="ml-2 text-red-600">Backdated</span>}</b>
              {l.amount != null && <b>KES {Number(l.amount).toLocaleString()}</b>}
            </span>
            <span className="block text-slate-500">{l.actorName || "—"} · {new Date(l.at).toLocaleString("en-GB")}</span>
            {(l.student || l.fee) && <span className="block">{l.student || l.fee}</span>}
          </button>
          {open === l.id && (
            <div className="border-t border-slate-200 p-3 space-y-1 break-words">
              {l.reason && <p><b>Reason:</b> {l.reason}</p>}
              {l.changes?.map((c) => <p key={c.field}><b>{c.field}:</b> {c.from} → {c.to}</p>)}
              {Object.entries(l.details || {}).map(([k, v]) => <p key={k}><span className="text-slate-500">{k}:</span> {show(v)}</p>)}
              {l.ip && <p className="text-slate-400">IP {l.ip}</p>}
            </div>
          )}
        </div>
      ))}

      {data && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Page {data.page} of {data.pages} · {data.total} entries</span>
          <span className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={`${field} disabled:opacity-40`}>Previous</button>
            <button type="button" disabled={page >= data.pages} onClick={() => setPage(page + 1)} className={`${field} disabled:opacity-40`}>Next</button>
          </span>
        </div>
      )}
    </div>
  );
}
