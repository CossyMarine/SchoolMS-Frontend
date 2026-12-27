import { useCallback, useEffect, useState } from "react";
import API from "../../api/axios";
import { Modal, Field, inp, primary, oops } from "../library/kit";

export const day = (d) => (d ? new Date(d).toLocaleDateString("en-GB") : "");
export const card = "bg-white border border-slate-200 rounded-xl p-4 text-xs";

const tones = {
  green: "bg-emerald-50 text-emerald-700", red: "bg-red-50 text-red-700",
  amber: "bg-amber-50 text-amber-800", slate: "bg-slate-100 text-slate-600",
};
export const Badge = ({ tone = "slate", children }) => (
  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${tones[tone]}`}>{children}</span>
);
export const Empty = ({ list, text }) =>
  list && !list.length ? <p className="text-sm text-slate-400">{text}</p> : null;

export function useList(url, key) {
  const [data, setData] = useState(null);
  const load = useCallback(
    () => API.get(url).then((r) => setData(r.data[key])).catch(oops), [url, key]);
  useEffect(() => { load(); }, [load]);
  return [data, load];
}

function Picker({ type, value, onPick }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState([]);
  useEffect(() => {
    if (q.trim().length < 2) return setList([]);
    const t = setTimeout(() => API.get("/sports/borrowers", { params: { type, q } })
      .then((r) => setList(r.data.borrowers)).catch(oops), 300);
    return () => clearTimeout(t);
  }, [q, type]);

  if (value) return (
    <button type="button" onClick={() => onPick(null)} className={`${inp} text-left`}>
      {value.name} ({value.ref}) ✕
    </button>
  );
  return (
    <div>
      <input className={inp} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name or number" />
      {list.map((b) => (
        <button type="button" key={b._id} onClick={() => { onPick(b); setQ(""); }}
          className="block w-full text-left px-3 py-2 text-xs border-b hover:bg-orange-50">
          {b.name} · {b.ref}
        </button>
      ))}
    </div>
  );
}

const initial = (fields) => Object.fromEntries(fields.map((f) => [f.name,
  f.value ?? (f.type === "checkbox" ? false : f.type === "borrower" ? null : f.options?.[0]?.[0] ?? "")]));

export function FormModal({ title, fields, submit = "Save", onSubmit, onClose, onDone }) {
  const [v, setV] = useState(() => initial(fields));
  const [busy, setBusy] = useState(false);
  const set = (name, value) =>
    setV((old) => ({ ...old, [name]: value, ...(name === "borrowerType" && { borrower: null }) }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSubmit(v);
      onDone?.();
      onClose();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        {fields.filter((f) => !f.show || f.show(v)).map((f) =>
          f.type === "checkbox" ? (
            <label key={f.name} className="flex gap-2 text-xs font-semibold">
              <input type="checkbox" className="accent-orange-500" checked={v[f.name]}
                onChange={(e) => set(f.name, e.target.checked)} />
              {f.label}
            </label>
          ) : f.type === "borrower" ? (
            <div key={f.name} className="text-xs font-semibold text-slate-600 space-y-1">
              <span>{f.label}</span>
              <Picker key={f.of || v.borrowerType} type={f.of || v.borrowerType}
                value={v[f.name]} onPick={(b) => set(f.name, b)} />
            </div>
          ) : (
            <Field key={f.name} label={f.label}>
              {f.options ? (
                <select className={inp} value={v[f.name]} onChange={(e) => set(f.name, e.target.value)}>
                  {f.options.map(([val, text]) => <option key={val} value={val}>{text}</option>)}
                </select>
              ) : (
                <input className={inp} type={f.type || "text"} required={f.required}
                  min={f.type === "number" ? 0 : undefined} step={f.step}
                  value={v[f.name]} onChange={(e) => set(f.name, e.target.value)} />
              )}
            </Field>
          ))}
        <button disabled={busy} className={`${primary} w-full`}>{busy ? "Saving…" : submit}</button>
      </form>
    </Modal>
  );
}
