// "More details" switch with one tick per field; off by default
import { useEffect, useState } from "react";
import API from "../../../api/axios";

export default function MoreFields({ value, onChange }) {
  const [open, setOpen] = useState(value.length > 0);
  const [fields, setFields] = useState([]);

  useEffect(() => {
    API.get("/students/import/fields").then((r) => setFields(r.data.fields)).catch(() => {});
  }, []);

  const toggle = () => {
    if (open) onChange([]);
    setOpen(!open);
  };
  const flip = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const titles = [...new Set(fields.map((f) => f.title))];

  return (
    <div className="border border-slate-200 rounded-xl p-3 space-y-3 text-left text-xs">
      <button type="button" role="switch" aria-checked={open} onClick={toggle} className="w-full flex justify-between items-center font-bold">
        More details {value.length > 0 && `(${value.length} chosen)`}
        <span className={`w-9 h-5 rounded-full p-0.5 ${open ? "bg-orange-500" : "bg-slate-300"}`}>
          <span className={`block w-4 h-4 rounded-full bg-white transition-transform ${open ? "translate-x-4" : ""}`} />
        </span>
      </button>
      {open && titles.map((title) => (
        <div key={title}>
          <p className="text-[11px] font-bold uppercase text-slate-500 mb-1">{title}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {fields.filter((f) => f.title === title).map((f) => (
              <label key={f.id} className="flex items-center gap-2">
                <input type="checkbox" className="accent-orange-500" checked={value.includes(f.id)} onChange={() => flip(f.id)} />
                {f.label}
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
