// src/components/admin/StudentsPage.jsx — follow-up list above the students table
import { useEffect, useState } from "react";
import API from "../../api/axios";
import StudentsTable from "./StudentsTable";

export default function StudentsPage({ focusStudentId, onFocusHandled, onOpenFees }) {
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(null);

  const load = () => API.get("/students/follow-up").then((r) => setData(r.data)).catch(() => {});
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-4">
      {data && data.total > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <button type="button" onClick={() => { if (!open) load(); setOpen(!open); }} className="text-sm font-bold text-amber-900">
            {data.total} learners need follow-up
            {data.urgent > 0 && ` · ${data.urgent} with permits expired or expiring`}
            {open ? " ▲" : " ▼"}
          </button>
          {open && (
            <div className="mt-3 max-h-72 overflow-y-auto space-y-2">
              {data.items.map((s) => (
                <button type="button" key={s.id} onClick={() => setPicked(s.id)}
                  className="block w-full text-left bg-white border border-amber-100 rounded-lg p-2 text-xs">
                  <b>{s.name}</b> · {s.admissionNumber} · {s.className}
                  <span className={`block ${s.urgent ? "text-red-700" : "text-slate-500"}`}>{s.issues.join(", ")}</span>
                </button>
              ))}
              {data.total > data.items.length && <p className="text-xs">Showing the first {data.items.length}.</p>}
            </div>
          )}
        </div>
      )}
      <StudentsTable
        focusStudentId={picked || focusStudentId}
        onFocusHandled={() => { setPicked(null); onFocusHandled?.(); }}
        onOpenFees={onOpenFees}
      />
    </div>
  );
}
