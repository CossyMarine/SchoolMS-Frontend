import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { primary, oops } from "../library/kit";
import { Empty, FormModal, card, day, useList } from "./kit";

export function Awards() {
  const [awards, load] = useList("/sports/awards", "awards");
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-3">
      <button onClick={() => setOpen(true)} className={primary}>+ Record award</button>
      <Empty list={awards} text="No awards yet." />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {awards?.map((a) => (
          <div key={a._id} className={card}>
            <b>{a.studentName}</b><p className="text-slate-500">{a.discipline}</p>
            <p className="font-bold text-orange-600">{a.award}</p>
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
  return (
    <div className="space-y-3">
      <p className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs">
        View only. Medical staff update these records.
      </p>
      <Empty list={flags} text="No activity flags." />
      {flags?.map((f) => (
        <div key={f._id} className={card}>
          <b>{f.student.firstName} {f.student.lastName} · {f.student.admissionNumber}</b>
          {f.restrictions && <p>Restriction: {f.restrictions}</p>}
          {f.emergencyInstructions && <p className="text-red-700">Emergency: {f.emergencyInstructions}</p>}
        </div>
      ))}
    </div>
  );
}

export function Activity() {
  const [logs] = useList("/sports/activity", "logs");
  return (
    <div className="space-y-2">
      <Empty list={logs} text="No activity yet." />
      {logs?.map((l) => (
        <div key={l._id} className={card}>
          <b className="capitalize">{l.action.replace("SPORTS_", "").replaceAll("_", " ").toLowerCase()}</b>
          <p className="text-slate-500">{l.actorName} · {new Date(l.createdAt).toLocaleString("en-GB")}</p>
          <p className="text-slate-500 break-words">
            {Object.entries(l.details || {}).filter(([, v]) => typeof v !== "object" && v !== "")
              .map(([k, v]) => `${k}: ${v}`).join(" · ")}
          </p>
        </div>
      ))}
    </div>
  );
}

export function Access() {
  const [staff, load] = useList("/sports/staff", "staff");
  const toggle = (s, sports) => API.patch(`/sports/staff/${s._id}`, { sports }).then(load).catch(oops);
  return (
    <div className="space-y-2">
      {staff?.map((s) => (
        <label key={s._id} className={`${card} flex justify-between gap-3`}>
          <span><b>{s.fullName}</b> · <span className="capitalize">{s.moderatorTitle || s.role}</span></span>
          <input type="checkbox" className="accent-orange-500" checked={!!s.extraRoles?.includes("sports")}
            onChange={(e) => toggle(s, e.target.checked)} />
        </label>
      ))}
    </div>
  );
}
