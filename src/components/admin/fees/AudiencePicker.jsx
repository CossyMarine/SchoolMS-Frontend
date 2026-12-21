// src/components/admin/fees/AudiencePicker.jsx — bill everyone, everyone except…, or only…
import { useEffect, useState } from "react";
import API from "../../../api/axios";
import { btn, inp } from "./shared";

const EMPTY = { mode: "all", classes: [], students: [], boarding: "", sponsorship: [] };
const chip = (on) => `px-3 py-2 rounded-lg border text-xs font-semibold ${on ? "border-orange-500 bg-orange-50 text-orange-700" : "border-slate-200 bg-white"}`;

export default function AudiencePicker({ value, classes, onChange }) {
  const v = { ...EMPTY, ...value };
  const [students, setStudents] = useState([]);
  const [q, setQ] = useState("");

  useEffect(() => {
    API.get("/fees/roster").then((r) => setStudents(r.data.students || [])).catch(() => {});
  }, []);

  const set = (patch) => onChange({ ...v, ...patch });
  const toggle = (key, id) => set({ [key]: v[key].includes(id) ? v[key].filter((x) => x !== id) : [...v[key], id] });
  const term = q.trim().toLowerCase();
  const matches = term ? students.filter((s) => !v.students.includes(s.id) && `${s.admissionNumber} ${s.name}`.toLowerCase().includes(term)).slice(0, 6) : [];

  return (
    <div className="space-y-2">
      <p className="text-[11px] font-semibold text-slate-500">Who is billed</p>
      <div className="flex flex-wrap gap-2">
        {[["all", "Bill everyone"], ["except", "Everyone except…"], ["only", "Only…"]].map(([k, l]) => (
          <button type="button" key={k} onClick={() => set({ mode: k })} className={chip(v.mode === k)}>{l}</button>
        ))}
      </div>
      {v.mode !== "all" && (
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => {
              const id = c._id || c.id;
              return <button type="button" key={id} onClick={() => toggle("classes", id)} className={chip(v.classes.includes(id))}>{c.name}</button>;
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            {[["boarder", "Boarders"], ["day", "Day scholars"]].map(([k, l]) => (
              <button type="button" key={k} onClick={() => set({ boarding: v.boarding === k ? "" : k })} className={chip(v.boarding === k)}>{l}</button>
            ))}
            {[["internal", "School sponsored"], ["external", "Externally sponsored"]].map(([k, l]) => (
              <button type="button" key={k} onClick={() => toggle("sponsorship", k)} className={chip(v.sponsorship.includes(k))}>{l}</button>
            ))}
          </div>
          <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} placeholder="Add by name or admission number" className={inp} />
          {matches.map((s) => (
            <button type="button" key={s.id} onClick={() => { toggle("students", s.id); setQ(""); }} className={`${btn} w-full text-left`}>{s.admissionNumber} · {s.name}</button>
          ))}
          <div className="flex flex-wrap gap-2">
            {v.students.map((id) => {
              const s = students.find((x) => x.id === id);
              return <button type="button" key={id} onClick={() => toggle("students", id)} className={chip(true)}>{s ? `${s.admissionNumber} · ${s.name}` : "Student"} ✕</button>;
            })}
          </div>
          <p className="text-[11px] text-slate-500">A student matching any choice is {v.mode === "only" ? "billed" : "left out"}.</p>
        </div>
      )}
    </div>
  );
}
