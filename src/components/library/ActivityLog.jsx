import { useEffect, useState } from "react";
import API from "../../api/axios";
import { inp, oops } from "./kit";

const show = (v) => Array.isArray(v) ? v.map(show).join(", ")
  : v && typeof v === "object" ? Object.entries(v).map(([k, x]) => `${k}: ${show(x)}`).join("; ") : String(v ?? "—");

export default function ActivityLog() {
  const [logs, setLogs] = useState([]);
  const [f, setF] = useState({ from: "", to: "" });
  const [q, setQ] = useState("");
  useEffect(() => { API.get("/library/activity", { params: f }).then((r) => setLogs(r.data.logs)).catch(oops); }, [f]);
  const shown = logs.filter((l) => `${l.action.replaceAll("_", " ")} ${l.actorName} ${show(l.details)}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm">
      <div className="p-4 border-b grid sm:grid-cols-3 gap-2">
        <input className={inp} placeholder="Search person, action or copy" value={q} onChange={(e) => setQ(e.target.value)} />
        <input type="date" className={inp} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <input type="date" className={inp} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
      </div>
      <div className="divide-y divide-slate-100 text-xs">
        {shown.map((l) => (
          <details key={l._id} className="p-4">
            <summary className="cursor-pointer">
              <b>{l.action.replace("LIBRARY_", "").replaceAll("_", " ")}</b> · {l.actorName} ({l.details?.actedAs}) · {new Date(l.createdAt).toLocaleString("en-KE")}
            </summary>
            {Object.entries(l.details || {}).map(([k, v]) => <p key={k} className="mt-1 text-slate-600"><b>{k}:</b> {show(v)}</p>)}
          </details>
        ))}
        {!shown.length && <p className="p-6 text-center text-slate-400">No activity</p>}
      </div>
    </section>
  );
}
