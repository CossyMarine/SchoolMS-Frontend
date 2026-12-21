// src/components/admin/AuditTrail.jsx — shared by Settings → Activity log and Fees → Audit
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import Select from "../ui/Select";

const field = "px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs";
const TONE = { high: "border-l-red-500 bg-red-50", medium: "border-l-amber-400 bg-white", low: "border-l-slate-200 bg-white" };
const nice = (s = "") => s.charAt(0) + s.slice(1).replace(/_/g, " ").toLowerCase();
const show = (v) => (v && typeof v === "object" ? JSON.stringify(v) : String(v ?? "—"));
const EMPTY = { q: "", student: "", actor: "", risk: "", from: "", to: "" };

export default function AuditTrail({ scope }) {
  const url = scope === "fees" ? "/fees/audit-logs" : "/settings/audit-logs";
  const [f, setF] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setPage(1); };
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

  const exportCsv = async () => {
    try {
      const r = await API.get(url, { params: { ...params, limit: 500 } });
      const cell = (v) => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const rows = [["When", "Who", "Action", "Risk", "Student", "Amount", "Reason"], ...r.data.logs.map((l) => [new Date(l.at).toLocaleString(), l.actorName, nice(l.action), l.risk, l.student, l.amount, l.reason])];
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([rows.map((x) => x.map(cell).join(",")).join("\n")], { type: "text/csv" }));
      a.download = "audit-log.csv";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      toast.error("Export failed");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {[["", "All"], ["high", "🔴 High risk"], ["medium", "🟠 Medium"], ["low", "⚪ Low"]].map(([k, l]) => (
          <button type="button" key={k} onClick={() => { setF((x) => ({ ...x, risk: k })); setPage(1); }} className={`${field} font-semibold ${f.risk === k ? "!border-orange-500 !bg-orange-50" : ""}`}>{l}</button>
        ))}
        <button type="button" onClick={exportCsv} className={`${field} ml-auto`}>Export CSV</button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        <input value={f.q} onChange={set("q")} placeholder="Action or staff" className={field} />
        <input value={f.student} onChange={set("student")} placeholder="Student or adm. no." className={field} />
        <Select value={f.actor} onChange={set("actor")} className={field}>
          <option value="">All staff</option>
          {(data?.actors || []).map((n) => <option key={n} value={n}>{n}</option>)}
        </Select>
        <input type="date" aria-label="From" value={f.from} onChange={set("from")} className={field} />
        <input type="date" aria-label="To" value={f.to} onChange={set("to")} className={field} />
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
