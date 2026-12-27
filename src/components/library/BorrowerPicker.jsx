import { useEffect, useState } from "react";
import API from "../../api/axios";
import { inp, oops } from "./kit";

export default function BorrowerPicker({ selected, onChange, single }) {
  const [type, setType] = useState("student");
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState("");
  const [stream, setStream] = useState("");
  const [q, setQ] = useState("");
  const [list, setList] = useState([]);

  useEffect(() => { API.get("/classes").then((r) => setClasses(r.data.classes || [])).catch(oops); }, []);
  useEffect(() => {
    setList([]);
    if (type === "student" && !classId) return;
    API.get("/library/borrowers", { params: { type, classId, stream } })
      .then((r) => setList(r.data.borrowers)).catch(oops);
  }, [type, classId, stream]);

  const reset = (fn) => (e) => { fn(e.target.value); onChange([], type); };
  const toggle = (b) => {
    const has = selected.some((s) => s._id === b._id);
    onChange(has ? selected.filter((s) => s._id !== b._id) : single ? [b] : [...selected, b], type);
  };
  const shown = list.filter((b) => `${b.name} ${b.ref}`.toLowerCase().includes(q.toLowerCase()));
  const streams = classes.find((c) => c._id === classId)?.streams || [];

  return (
    <div className="space-y-2">
      <div className="grid sm:grid-cols-3 gap-2">
        <select className={inp} value={type} onChange={(e) => { setType(e.target.value); onChange([], e.target.value); }}>
          <option value="student">Students</option>
          <option value="teacher">Teachers</option>
        </select>
        {type === "student" && (
          <select className={inp} value={classId} onChange={reset((v) => { setClassId(v); setStream(""); })}>
            <option value="">Select class</option>
            {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        )}
        {type === "student" && streams.length > 0 && (
          <select className={inp} value={stream} onChange={reset(setStream)}>
            <option value="">All streams</option>
            {streams.map((s) => <option key={s._id}>{s.name}</option>)}
          </select>
        )}
      </div>
      {list.length > 0 && (
        <>
          <input className={inp} placeholder="Search name or number" value={q} onChange={(e) => setQ(e.target.value)} />
          {!single && (
            <button type="button" className="text-xs font-semibold text-orange-600"
              onClick={() => onChange(selected.length ? [] : shown, type)}>
              {selected.length ? "Clear selection" : "Select all"}
            </button>
          )}
          <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
            {shown.map((b) => (
              <label key={b._id} className="flex gap-3 px-3 py-2 text-sm">
                <input type="checkbox" checked={selected.some((s) => s._id === b._id)} onChange={() => toggle(b)} />
                {b.name} <span className="text-slate-400">{b.ref}</span>
              </label>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
