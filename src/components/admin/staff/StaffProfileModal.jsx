import { useEffect, useState } from "react";
import API from "../../../api/axios";

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Never";
const human = (k) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

function Card({ title, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h4 className="text-base font-bold mb-1">{title}</h4>
      <div className="divide-y divide-slate-100 text-sm">{children}</div>
    </section>
  );
}

const Row = ({ k, children }) => (
  <div className="flex justify-between gap-4 py-3">
    <span className="text-slate-600">{k}</span>
    <span className="font-semibold text-right break-all">{children}</span>
  </div>
);

function Action({ icon, label, onClick, on, danger }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`flex flex-col items-center justify-center gap-1 min-h-[64px] rounded-xl border text-xs font-semibold p-1 ${
        on ? "bg-orange-600 border-orange-600 text-white" : danger ? "border-red-200 text-red-600" : "border-slate-300 text-slate-800"
      }`}
    >
      <i className={`fa-solid ${icon} text-lg`} />
      {label}
    </button>
  );
}

export default function StaffProfileModal({ staff: s, isSelf, isAdmin, onClose, onEdit, onTeaching, onReset, onStatus, onAccess }) {
  const [load, setLoad] = useState(null);
  const t = s.teacher;
  const isTeacher = s.role === "teacher";
  const canExtra = isAdmin && ["teacher", "moderator"].includes(s.role);
  const has = (r) => !!s.extraRoles?.includes(r);
  const granted = Object.entries(s.permissions || {}).filter(([, v]) => v).map(([k]) => human(k));

  useEffect(() => {
    if (!t?.id || !isTeacher) return;
    let alive = true;
    API.get(`/teachers/${t.id}/assignments`)
      .then((res) => alive && setLoad(res.data))
      .catch(() => alive && setLoad({ assignments: [], failed: true }));
    return () => { alive = false; };
  }, [s, t?.id, isTeacher]);

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/40 flex justify-end" onClick={onClose}>
      <div className="w-full max-w-xl h-full overflow-y-auto bg-slate-50" onClick={(e) => e.stopPropagation()}>
        <div className="bg-orange-900 text-white p-4">
          <div className="flex justify-end">
            <button onClick={onClose} aria-label="Close" className="w-11 h-11"><i className="fa-solid fa-xmark text-xl" /></button>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 shrink-0 rounded-full bg-orange-100 text-orange-900 text-2xl font-bold flex items-center justify-center">
              {(s.fullName || "?").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
            </div>
            <div className="min-w-0">
              <h3 className="text-2xl font-bold leading-tight break-words">{s.fullName}</h3>
              <p className="capitalize">{s.role === "moderator" ? s.moderatorTitle || "Moderator" : s.role}</p>
              {t?.staffId && <p className="font-mono">{t.staffId}</p>}
              <span className={`inline-block mt-1 px-3 py-0.5 rounded-full text-sm font-semibold ${s.isActive ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-800"}`}>
                {s.isActive ? "Active" : "Disabled"}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 p-3 bg-white border-b border-slate-200">
          {s.phone && <Action icon="fa-phone" label="Call" onClick={() => window.location.assign(`tel:${s.phone}`)} />}
          {s.email && <Action icon="fa-envelope" label="Email" onClick={() => window.location.assign(`mailto:${s.email}`)} />}
          <Action icon="fa-pen" label="Edit" onClick={onEdit} />
          {isTeacher && t && <Action icon="fa-chalkboard-user" label="Teaching" onClick={onTeaching} />}
          {isTeacher && <Action icon="fa-book-bookmark" label="Librarian" on={has("librarian")} onClick={() => onAccess("librarian")} />}
          {canExtra && <Action icon="fa-utensils" label="Kitchen" on={has("kitchen")} onClick={() => onAccess("kitchen")} />}
          {canExtra && <Action icon="fa-door-open" label="Gate" on={has("gate")} onClick={() => onAccess("gate")} />}
          {!isSelf && <Action icon="fa-key" label="Password" onClick={onReset} />}
          {!isSelf && <Action icon={s.isActive ? "fa-ban" : "fa-circle-check"} label={s.isActive ? "Deactivate" : "Activate"} danger={s.isActive} onClick={onStatus} />}
        </div>

        <div className="p-3 space-y-3">
          <Card title="Contact and sign-in">
            <Row k="Phone">{s.phone || "Not given"}</Row>
            <Row k="Email">{s.email || "Not given"}</Row>
            <Row k="Last sign-in">{fmtDate(s.lastLoginAt)}</Row>
          </Card>

          {isTeacher && (
            <Card title="Teaching">
              {load?.classTeacherOf && (
                <Row k="Class teacher of">{load.classTeacherOf.class.name} {load.classTeacherOf.stream}</Row>
              )}
              {!t ? <p className="py-3">No teacher record</p>
                : !load ? <p className="py-3 text-slate-500">Loading…</p>
                : load.failed ? <p className="py-3 text-red-600">Couldn't load subjects</p>
                : !load.assignments.length ? <p className="py-3 text-amber-700 font-semibold">No subjects assigned</p>
                : load.assignments.map((a) => <Row key={a._id} k={a.subject.name}>{a.class.name} {a.stream || "(all streams)"}</Row>)}
            </Card>
          )}

          {s.role === "moderator" && (
            <Card title="Access">
              <p className="py-3 font-semibold">{granted.join(", ") || "Nothing granted"}</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
