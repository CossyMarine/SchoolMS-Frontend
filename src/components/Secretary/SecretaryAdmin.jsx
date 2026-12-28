// components/Secretary/SecretaryAdmin.jsx — the whole secretary desk inside admin
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { card, inp, Empty } from "../Gate/GateUI";
import Studio from "../Studio/Studio";
import DeskProvider, { errorText } from "./DeskProvider";
import Today from "./Today";
import Records from "./Records";
import More from "./More";

function Access() {
  const [staff, setStaff] = useState(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    API.get("/secretary/staff").then((r) => setStaff(r.data.staff)).catch((e) => toast.error(errorText(e)));
  }, []);

  const toggle = async (u, on) => {
    setBusy(u._id);
    try {
      const { data } = await API.patch(`/secretary/access/${u._id}`, { secretary: on });
      setStaff((list) => list.map((x) => (x._id === u._id ? { ...x, extraRoles: data.user.extraRoles } : x)));
      toast.success(on ? "Access granted" : "Access removed");
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy("");
    }
  };

  if (!staff) return <Empty>Loading…</Empty>;
  const shown = staff.filter((u) => `${u.fullName} ${u.moderatorTitle || u.role}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-2">
      <input className={inp} type="search" placeholder="Search staff" value={q} onChange={(e) => setQ(e.target.value)} />
      {shown.length === 0 && <Empty>No staff found.</Empty>}
      {shown.map((u) => {
        const on = !!u.extraRoles?.includes("secretary");
        return (
          <div key={u._id} className={`${card} !p-3 flex items-center justify-between gap-3 text-sm`}>
            <span>
              <b>{u.fullName}</b>
              <small className="block text-slate-500 capitalize">{u.moderatorTitle || u.role}</small>
            </span>
            <button role="switch" aria-checked={on} aria-label={`Secretary access for ${u.fullName}`}
              disabled={busy === u._id} onClick={() => toggle(u, !on)}
              className={`w-12 h-7 shrink-0 rounded-full p-1 transition ${on ? "bg-brand-orange" : "bg-slate-300"}`}>
              <span className={`block w-5 h-5 rounded-full bg-white transition ${on ? "translate-x-5" : ""}`} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

const TABS = [
  ["today", "Today", "fa-house"],
  ["studio", "Studio", "fa-file-pen"],
  ["records", "Records", "fa-clipboard-list"],
  ["more", "More", "fa-bars"],
  ["access", "Access", "fa-key"],
];

export default function SecretaryAdmin() {
  const [tab, setTab] = useState("today");
  const [kind, setKind] = useState("enquiry");
  const [startNew, setStartNew] = useState(false);
  const started = useCallback(() => setStartNew(false), []);
  const openRecords = (k, create = false) => { setKind(k); setStartNew(create); setTab("records"); };

  return (
    <DeskProvider>
      <div className="space-y-4">
        <div className="grid grid-cols-5 gap-1 rounded-2xl bg-brand-dark p-1.5 print:hidden">
          {TABS.map(([key, label, icon]) => (
            <button key={key} onClick={() => setTab(key)} aria-pressed={tab === key}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-h-[52px] rounded-xl text-[11px] sm:text-sm font-bold ${
                tab === key ? "bg-brand-orange text-white" : "text-white/80"}`}>
              <i className={`fa-solid ${icon} text-base`} />
              {label}
            </button>
          ))}
        </div>

        {tab === "today" && <Today openRecords={openRecords} openStudio={() => setTab("studio")} />}
        {tab === "studio" && <Studio area="desk" />}
        {tab === "records" && <Records kind={kind} setKind={setKind} startNew={startNew} onStarted={started} />}
        {tab === "more" && <More />}
        {tab === "access" && <Access />}
      </div>
    </DeskProvider>
  );
}
