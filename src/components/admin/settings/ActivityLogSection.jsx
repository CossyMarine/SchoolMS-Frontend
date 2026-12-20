// src/components/admin/settings/ActivityLogSection.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const card = "bg-white rounded-xl border border-slate-200";
const field =
  "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";

const humanize = (code = "") => {
  const s = code.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export default function ActivityLogSection() {
  const [q, setQ] = useState("");
  const [hideLogins, setHideLogins] = useState(true);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const t = setTimeout(() => {
      API.get("/settings/audit-logs", {
        params: { q: q.trim() || undefined, hideLogins: hideLogins ? "1" : undefined, page },
      })
        .then((res) => alive && setData(res.data))
        .catch((err) => alive && toast.error(err.response?.data?.message || "Failed to load activity log"))
        .finally(() => alive && setLoading(false));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q, hideLogins, page]);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-bold text-sm">Activity log</h3>
        <p className="text-xs text-slate-500">Who did what, newest first.</p>
      </div>

      <div className={`${card} p-3 flex flex-wrap gap-3 items-center`}>
        <div className="relative flex-1 min-w-[200px]">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Search person or action..."
            className={`${field} w-full pl-9`}
          />
        </div>
        <label className="flex items-center gap-1.5 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={hideLogins}
            onChange={(e) => { setHideLogins(e.target.checked); setPage(1); }}
            className="accent-orange-500"
          />
          Hide sign-ins
        </label>
      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">When</th>
                <th className="px-5 py-3">Who</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">On</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && !data ? (
                <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-400">Loading…</td></tr>
              ) : !data || data.logs.length === 0 ? (
                <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-400">No activity found.</td></tr>
              ) : (
                data.logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="px-5 py-2.5 whitespace-nowrap text-slate-500">
                      {new Date(l.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-5 py-2.5 font-medium">{l.actorName || "—"}</td>
                    <td className="px-5 py-2.5">{humanize(l.action)}</td>
                    <td className="px-5 py-2.5 text-slate-500">{l.targetType || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>{data ? `Page ${data.page} of ${data.pages} · ${data.total} entries` : ""}</span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={!data || page <= 1}
              className="px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={!data || page >= data.pages}
              className="px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
