import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { alt, btn, card, inp, Chips, Empty } from "../Gate/GateUI";
import AuditLog from "./AuditLog";
import { errorText } from "./DeskProvider";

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

export default function SecretaryAdmin() {
  const [view, setView] = useState("Access");
  const navigate = useNavigate();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chips list={["Access", "Activity log"]} value={view} onChange={setView} />
        <button className={view === "Access" ? btn : alt} onClick={() => navigate("/secretary")}>Open secretary portal</button>
      </div>
      {view === "Access" ? <Access /> : <AuditLog />}
    </div>
  );
}
