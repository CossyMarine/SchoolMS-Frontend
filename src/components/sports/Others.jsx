// components/sports/Others.jsx — awards, flags, activity log, staff access
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { inp, oops } from "../library/kit";
import { Empty, FormModal, useList } from "./kit";

const row = "rounded-2xl border border-slate-200 bg-white p-4";
const search = `${inp} !min-h-[48px] !rounded-xl`;
const has = (text, q) => text.toLowerCase().includes(q.toLowerCase());

export function Awards() {
  const [awards, load] = useList("/sports/awards", "awards");
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-3">
      <button onClick={() => setOpen(true)}
        className="w-full max-w-3xl min-h-[48px] rounded-xl bg-brand-orange text-sm font-bold text-white">
        <i className="fa-solid fa-plus mr-2" />Record award
      </button>
      <Empty list={awards} text="No awards yet." />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {awards?.map((a) => (
          <div key={a._id} className={`${row} flex gap-3`}>
            <i className="fa-solid fa-trophy text-2xl text-brand-orange" />
            <div>
              <p className="font-extrabold">{a.studentName}</p>
              <p className="text-sm text-slate-500">{a.discipline}</p>
              <p className="text-sm font-bold text-[#D9430F]">{a.award}</p>
            </div>
          </div>
        ))}
      </div>
      {open && <FormModal title="Record award" onClose={() => setOpen(false)} onDone={load}
        fields={[
          { name: "student", label: "Learner", type: "borrower", of: "student" },
          { name: "discipline", label: "Discipline", required: true },
          { name: "award", label: "Award / note" },
        ]}
        onSubmit={async (v) => {
          if (!v.student) { toast.error("Pick a learner"); throw new Error("No learner"); }
          await API.post("/sports/awards", { ...v, studentId: v.student._id });
        }} />}
    </div>
  );
}

export function Flags() {
  const [flags] = useList("/sports/flags", "flags");
  const [q, setQ] = useState("");
  const shown = flags?.filter((f) =>
    has(`${f.student.firstName} ${f.student.lastName} ${f.student.admissionNumber}`, q));
  return (
    <div className="space-y-3 max-w-3xl">
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
        View only. Medical staff update these records.
      </p>
      <input className={search} placeholder="Check a learner before they play" value={q}
        onChange={(e) => setQ(e.target.value)} />
      <Empty list={shown} text={q ? "No flag found for that name." : "No activity flags."} />
      {shown?.map((f) => (
        <div key={f._id} className={`${row} !border-2 space-y-2 ${f.emergencyInstructions ? "!border-red-500" : ""}`}>
          <p className="font-extrabold">{f.student.firstName} {f.student.lastName}
            <span className="ml-2 text-sm font-medium text-slate-500">{f.student.admissionNumber}</span></p>
          {f.restrictions && <p className="text-sm"><b>Restriction:</b> {f.restrictions}</p>}
          {f.emergencyInstructions && (
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800"><b>Emergency:</b> {f.emergencyInstructions}</p>
          )}
        </div>
      ))}
    </div>
  );
}

export function Activity() {
  const [logs] = useList("/sports/activity", "logs");
  const [q, setQ] = useState("");
  const name = (l) => l.action.replace("SPORTS_", "").replaceAll("_", " ").toLowerCase();
  const detail = (l) => Object.entries(l.details || {})
    .filter(([, v]) => typeof v !== "object" && v !== "")
    .map(([k, v]) => `${k}: ${v}`).join(" · ");
  const shown = logs?.filter((l) => has(`${name(l)} ${l.actorName} ${detail(l)}`, q));
  return (
    <div className="space-y-2 max-w-3xl">
      <input className={search} placeholder="Search person or action" value={q} onChange={(e) => setQ(e.target.value)} />
      <Empty list={shown} text="No activity found." />
      {shown?.map((l) => (
        <div key={l._id} className={row}>
          <p className="font-bold capitalize">{name(l)}</p>
          <p className="text-sm text-slate-500">{l.actorName} · {new Date(l.createdAt).toLocaleString("en-GB")}</p>
          <p className="text-sm text-slate-600 break-words">{detail(l)}</p>
        </div>
      ))}
    </div>
  );
}

export function Access() {
  const [staff, load] = useList("/sports/staff", "staff");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");
  const toggle = async (s, sports) => {
    setBusy(s._id);
    try {
      await API.patch(`/sports/staff/${s._id}`, { sports });
      await load();
      toast.success(sports ? "Access granted" : "Access removed");
    } catch (err) {
      oops(err);
    } finally {
      setBusy("");
    }
  };
  const shown = staff?.filter((s) => has(`${s.fullName} ${s.moderatorTitle || s.role}`, q));
  return (
    <div className="space-y-2 max-w-3xl">
      <input className={search} placeholder="Search staff" value={q} onChange={(e) => setQ(e.target.value)} />
      <Empty list={shown} text="No staff found." />
      {shown?.map((s) => {
        const on = !!s.extraRoles?.includes("sports");
        return (
          <div key={s._id} className={`${row} flex items-center justify-between gap-3`}>
            <span>
              <b>{s.fullName}</b>
              <small className="block text-slate-500 capitalize">{s.moderatorTitle || s.role}</small>
            </span>
            <button role="switch" aria-checked={on} aria-label={`Sports access for ${s.fullName}`}
              disabled={busy === s._id} onClick={() => toggle(s, !on)}
              className={`w-14 h-8 shrink-0 rounded-full p-1 ${on ? "bg-brand-orange" : "bg-slate-300"}`}>
              <span className={`block w-6 h-6 rounded-full bg-white transition-transform ${on ? "translate-x-6" : ""}`} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
