import { useState } from "react";

export function Chip({ on, children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`px-4 py-2 rounded-full text-xs font-semibold border transition disabled:opacity-50 ${
        on ? "bg-orange-500 border-orange-500 text-white shadow-sm" : "bg-white border-slate-200 text-slate-600 hover:border-orange-300"
      }`}
    >
      {children}
    </button>
  );
}

export const Card = ({ title, hint, children }) => (
  <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
    <div>
      <h3 className="font-bold text-slate-900">{title}</h3>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
    {children}
  </section>
);

export function TeacherPick({ teachers, value, onChange }) {
  const [q, setQ] = useState("");
  const chosen = teachers.find((t) => t._id === value);
  if (chosen) return <Chip on onClick={() => onChange("")}>{chosen.user?.fullName} ✕</Chip>;
  const matches = q ? teachers.filter((t) => t.user?.fullName.toLowerCase().includes(q.toLowerCase())).slice(0, 4) : [];
  return (
    <div className="space-y-1">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Invigilator name" className="border border-slate-200 rounded-lg px-3 py-2 text-xs w-full" />
      <div className="flex flex-wrap gap-1">
        {matches.map((t) => <Chip key={t._id} onClick={() => { onChange(t._id); setQ(""); }}>{t.user?.fullName}</Chip>)}
      </div>
    </div>
  );
}
