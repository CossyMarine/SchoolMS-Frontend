import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { alt, card, inp, Chips, Empty, Field } from "../Gate/GateUI";
import { errorText } from "./DeskProvider";

const CATS = {
  All: "", Enquiries: "enquiry", Visitors: "visitor", Appointments: "appointment", Meetings: "meeting",
  Messages: "message", Letters: "letter", Tasks: "task", Gate: "gate", Documents: "document",
  Settings: "settings", Access: "access", Security: "security",
};
const ICONS = {
  enquiry: "fa-circle-question", visitor: "fa-user", appointment: "fa-calendar-check", meeting: "fa-people-group",
  message: "fa-message", letter: "fa-envelope", task: "fa-list-check", gate: "fa-door-open",
  document: "fa-file-lines", settings: "fa-gear", access: "fa-key", security: "fa-shield-halved",
};

export default function AuditLog() {
  const [filters, setFilters] = useState({ q: "", cat: "All", from: "", to: "", page: 1 });
  const [data, setData] = useState(null);
  const set = (k) => (v) => setFilters((f) => ({ ...f, [k]: v, page: 1 }));

  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      API.get("/secretary/audit", { params: { ...filters, cat: CATS[filters.cat] } })
        .then((r) => live && setData(r.data))
        .catch((e) => toast.error(errorText(e)));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [filters]);

  const days = {};
  data?.entries.forEach((e) => {
    const day = new Date(e.at).toLocaleDateString(undefined, { dateStyle: "full" });
    (days[day] ||= []).push(e);
  });

  return (
    <div className="space-y-3">
      <div className={`${card} space-y-3`}>
        <input className={inp} type="search" placeholder="Search person, record or action" value={filters.q}
          onChange={(e) => set("q")(e.target.value)} />
        <Chips list={Object.keys(CATS)} value={filters.cat} onChange={set("cat")} />
        <div className="grid grid-cols-2 gap-2">
          <Field label="From" type="date" value={filters.from} onChange={set("from")} />
          <Field label="To" type="date" value={filters.to} onChange={set("to")} />
        </div>
        {data && <small className="text-slate-500">{data.total} entries</small>}
      </div>

      {!data && <Empty>Loading…</Empty>}
      {data?.entries.length === 0 && <Empty>No activity found.</Empty>}

      {Object.entries(days).map(([day, entries]) => (
        <section key={day} className="space-y-2">
          <h3 className="text-xs font-bold uppercase text-slate-500">{day}</h3>
          <ol className="border-l-2 border-brand-orange-light ml-4 space-y-2">
            {entries.map((e) => (
              <li key={e.id} className="relative pl-6">
                <span className="absolute -left-[13px] top-3 w-6 h-6 grid place-items-center rounded-full bg-brand-orange text-white text-[10px]">
                  <i className={`fa-solid ${ICONS[e.cat] || "fa-circle"}`} />
                </span>
                <details className={`${card} !p-3 text-sm`}>
                  <summary className="cursor-pointer">
                    <b>{e.action}</b> {e.who}
                    <small className="block text-slate-500">
                      {new Date(e.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })} · {e.by}
                    </small>
                  </summary>
                  {e.why && <p className="mt-2">Reason: {e.why}</p>}
                  {e.changes?.map(([field, before, after]) => (
                    <p key={field} className="mt-1 break-words">
                      <span className="text-slate-500 capitalize">{field}: </span>
                      {before && <s className="text-slate-400 mr-2">{before}</s>}
                      <b>{after || "cleared"}</b>
                    </p>
                  ))}
                </details>
              </li>
            ))}
          </ol>
        </section>
      ))}

      {data && data.total > 40 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <button className={alt} disabled={filters.page === 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>Newer</button>
          <span>Page {filters.page} of {Math.ceil(data.total / 40)}</span>
          <button className={alt} disabled={filters.page * 40 >= data.total} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>Older</button>
        </div>
      )}
    </div>
  );
}
