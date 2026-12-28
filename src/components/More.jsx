import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { card, inp, Chips, Empty } from "../Gate/GateUI";
import StaffNotices from "../StaffNotices";
import AuditLog from "./AuditLog";
import { errorText } from "./DeskProvider";

function People() {
  const [type, setType] = useState("Students");
  const [q, setQ] = useState("");
  const [people, setPeople] = useState([]);

  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      API.get("/studio/desk/people", { params: { q, type: type === "Staff" ? "staff" : "student" } })
        .then((r) => live && setPeople(r.data.people))
        .catch((e) => toast.error(errorText(e)));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [type, q]);

  return (
    <div className="space-y-2">
      <Chips list={["Students", "Staff"]} value={type} onChange={(v) => { setPeople([]); setType(v); }} />
      <input className={inp} type="search" placeholder="Search name or admission number" value={q} onChange={(e) => setQ(e.target.value)} />
      {people.length === 0 && <Empty>No one found.</Empty>}
      {people.map((p) => (
        <div key={p.id} className={`${card} !p-3 text-sm`}>
          <b>{p.name}</b>
          <small className="block text-slate-500">
            {p.adm ? [p.adm, p.className, p.guardian && `Guardian: ${p.guardian}`].filter(Boolean).join(" · ") : p.role}
          </small>
        </div>
      ))}
    </div>
  );
}

function Events() {
  const [events, setEvents] = useState(null);
  useEffect(() => {
    API.get("/events").then((r) => setEvents(r.data.events)).catch((e) => toast.error(errorText(e)));
  }, []);
  if (!events) return <Empty>Loading…</Empty>;
  return (
    <div className="space-y-2">
      {events.length === 0 && <Empty>No coming events.</Empty>}
      {events.map((e) => (
        <div key={e._id} className={`${card} !p-3 text-sm`}>
          <b>{e.title}</b>
          <small className="block text-brand-orange-hover font-bold">
            {new Date(`${e.date}T00:00`).toLocaleDateString(undefined, { dateStyle: "medium" })}
          </small>
          {e.details && <p>{e.details}</p>}
        </div>
      ))}
    </div>
  );
}

const VIEWS = { "Activity log": AuditLog, People, Notices: StaffNotices, Events };

export default function More() {
  const [view, setView] = useState("Activity log");
  const View = VIEWS[view];
  return (
    <div className="space-y-3">
      <Chips list={Object.keys(VIEWS)} value={view} onChange={setView} />
      <View />
    </div>
  );
}
