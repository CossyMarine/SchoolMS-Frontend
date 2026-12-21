// src/components/admin/overview/OverviewToolbar.jsx
import { useEffect, useRef, useState } from "react";
import API from "../../../api/axios";
import { escapeRegex } from "./shared";

export default function OverviewToolbar({ classes, classId, onClassChange, onOpenStudent }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    const term = q.trim();
    if (!term) { setResults([]); return; }
    const t = setTimeout(() => {
      API.get("/students", { params: { search: escapeRegex(term) } })
        .then((res) => setResults((res.data.students || []).slice(0, 6)))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const close = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  return (
    <>
      <div ref={wrapRef} className="relative flex-1 max-w-md">
        <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search name or admission no..."
          className="w-full pl-9 pr-3 py-2 bg-slate-100 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-400"
        />
        {open && q.trim() && (
          <div className="absolute top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
            {results.length === 0 ? (
              <p className="px-3 py-2 text-xs text-slate-500">No match</p>
            ) : (
              results.map((s) => (
                <button
                  key={s._id}
                  onClick={() => { setOpen(false); setQ(""); onOpenStudent(s._id); }}
                  className="block w-full text-left px-3 py-2 text-xs hover:bg-orange-50"
                >
                  <b>{s.admissionNumber}</b> · {s.firstName} {s.lastName}{" "}
                  <span className="text-slate-400">{s.class?.name}{s.stream ? ` ${s.stream}` : ""}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>
      <select
        value={classId}
        onChange={(e) => onClassChange(e.target.value)}
        className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium"
      >
        <option value="">All classes</option>
        {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
      </select>
    </>
  );
}
