import { useEffect, useRef, useState } from "react";
import API from "../../../api/axios";
import { escapeRegex } from "./shared";

export default function OverviewToolbar({ classes, classId, onClassChange, onOpenStudent }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const searchRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const term = q.trim();
    if (!term) { setResults([]); return; }
    let alive = true;
    const t = setTimeout(() => {
      API.get("/students", { params: { search: escapeRegex(term) } })
        .then((res) => alive && setResults((res.data.students || []).slice(0, 6)))
        .catch(() => alive && setResults([]));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);

  useEffect(() => {
    const close = (e) => {
      if (!searchRef.current?.contains(e.target)) setOpen(false);
      if (!menuRef.current?.contains(e.target)) setMenu(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const options = [{ _id: "", name: "All classes" }, ...classes];

  return (
    <>
      <div ref={searchRef} className="relative flex-1 min-w-[180px] max-w-xs">
        <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-stone-400 text-xs" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search name or admission no..."
          className="w-full pl-9 pr-3 py-2 bg-[#FFFBF7] border border-[#F2E7DD] rounded-xl text-xs focus:outline-none focus:border-orange-500"
        />
        {open && q.trim() && (
          <div className="absolute z-20 top-full mt-1 w-full bg-white border border-[#EFE4DA] rounded-xl shadow-lg overflow-hidden">
            {results.length === 0 ? (
              <p className="px-3 py-2 text-xs text-slate-500">No match</p>
            ) : (
              results.map((s) => (
                <button key={s._id} onClick={() => { setOpen(false); setQ(""); onOpenStudent(s._id); }}
                  className="block w-full text-left px-3 py-2 text-xs hover:bg-orange-50">
                  <b>{s.admissionNumber}</b> · {s.firstName} {s.lastName}{" "}
                  <span className="text-slate-400">{s.class?.name}{s.stream ? ` ${s.stream}` : ""}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div ref={menuRef} className="relative">
        <button onClick={() => setMenu((m) => !m)} aria-expanded={menu}
          className="flex items-center gap-2 px-3 py-2 bg-white border border-[#E9D9CA] rounded-xl text-xs font-bold hover:border-orange-500">
          {options.find((c) => c._id === classId)?.name || "All classes"}
          <i className="fa-solid fa-chevron-down text-[10px] text-orange-500" />
        </button>
        {menu && (
          <div className="absolute right-0 z-20 mt-1 w-48 max-h-64 overflow-y-auto bg-white border border-[#EFE4DA] rounded-xl shadow-lg p-1">
            {options.map((c) => (
              <button key={c._id} onClick={() => { onClassChange(c._id); setMenu(false); }}
                className={`block w-full text-left px-3 py-2 rounded-lg text-xs ${c._id === classId ? "bg-orange-50 text-orange-700 font-bold" : "hover:bg-slate-50"}`}>
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
