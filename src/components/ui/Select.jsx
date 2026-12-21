// src/components/ui/Select.jsx — drop-in replacement for <select> with <option> children
import { Children, useState } from "react";
import { createPortal } from "react-dom";

export default function Select({ value, onChange, children, required, disabled, className = "" }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const options = Children.toArray(children).filter((c) => c?.props).map((c) => {
    const label = [].concat(c.props.children).join("");
    return { value: String(c.props.value ?? label), label, disabled: c.props.disabled };
  });
  const current = options.find((o) => o.value === String(value ?? ""));
  const pick = (v) => {
    onChange({ target: { value: v } });
    setOpen(false);
    setQ("");
  };

  return (
    <div className="relative">
      <button type="button" disabled={disabled} onClick={() => setOpen(true)} className={`${className} w-full flex items-center justify-between gap-2 text-left disabled:opacity-50`}>
        <span className="truncate">{current?.label || "Select…"}</span>
        <i className="fa-solid fa-chevron-down text-[10px] text-slate-400" />
      </button>
      {required && <input tabIndex={-1} required value={value ?? ""} onChange={() => {}} className="absolute bottom-0 left-1/2 h-0 w-0 opacity-0" />}
      {open && createPortal(
        <div className="fixed inset-0 z-[70] bg-slate-900/50 flex items-end sm:items-center justify-center" onClick={() => setOpen(false)}>
          <div className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-3 max-h-[70vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            {options.length > 7 && <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="mb-2 px-3 py-2 text-sm border border-slate-300 rounded-lg" />}
            <div className="overflow-y-auto">
              {options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())).map((o) => (
                <button type="button" key={o.value} disabled={o.disabled} onClick={() => pick(o.value)} className={`w-full text-left px-3 py-3 rounded-lg text-sm disabled:opacity-40 ${o === current ? "bg-orange-50 text-orange-700 font-semibold" : "hover:bg-slate-50"}`}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
