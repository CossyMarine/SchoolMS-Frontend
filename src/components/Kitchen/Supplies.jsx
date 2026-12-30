import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, Field, inp, primary, btn, oops } from "../library/kit";
import { card, Badge } from "../sports/kit";
import { useData, DAYS } from "./parts";
import { ORIGINS, originOf } from "./origins";

function SupplyModal({ supply, items, onClose, onSaved }) {
  const [v, setV] = useState({
    item: supply.item?._id || "", origin: supply.origin || "bought", source: supply.source || "",
    qty: supply.qty || "", time: supply.time || "06:00", days: supply.days || [1, 2, 3, 4, 5], paused: !!supply.paused,
  });
  const set = (k, value) => setV((old) => ({ ...old, [k]: value }));
  const run = async (request) => {
    try { await request(); onSaved(); onClose(); }
    catch (err) { oops(err); }
  };
  const submit = (e) => {
    e.preventDefault();
    if (!v.days.length) return toast.error("Choose the delivery days");
    run(() => (supply._id ? API.put(`/kitchen/supplies/${supply._id}`, v) : API.post("/kitchen/supplies", v)));
  };

  return (
    <Modal title="Regular supply" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Food">
          <select className={inp} required value={v.item} onChange={(e) => set("item", e.target.value)}>
            <option value="">Choose food</option>
            {items.map((i) => <option key={i._id} value={i._id}>{i.name} ({i.unit})</option>)}
          </select>
        </Field>
        <div className="flex flex-wrap gap-2">
          {ORIGINS.map((o) => (
            <button type="button" key={o.value} aria-pressed={v.origin === o.value}
              className={`${btn} ${v.origin === o.value ? "!border-orange-500 bg-orange-50" : ""}`}
              onClick={() => set("origin", o.value)}>{o.label}</button>
          ))}
        </div>
        <Field label={originOf(v.origin).from}>
          <input className={inp} required maxLength={80} value={v.source} onChange={(e) => set("source", e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((d, i) => (
            <button type="button" key={d} aria-pressed={v.days.includes(i)}
              className={`${btn} ${v.days.includes(i) ? "!border-orange-500 bg-orange-50" : ""}`}
              onClick={() => set("days", v.days.includes(i) ? v.days.filter((x) => x !== i) : [...v.days, i])}>{d}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Usual amount">
            <input className={inp} type="number" min="0" step="any" required value={v.qty} onChange={(e) => set("qty", e.target.value)} />
          </Field>
          <Field label="Time">
            <input className={inp} type="time" required value={v.time} onChange={(e) => set("time", e.target.value)} />
          </Field>
        </div>
        <label className="flex gap-2 text-xs font-semibold">
          <input type="checkbox" className="accent-orange-500" checked={v.paused} onChange={(e) => set("paused", e.target.checked)} />
          Paused
        </label>
        <button className={`${primary} w-full`}>Save supply</button>
        {supply._id && (
          <button type="button" className={`${btn} w-full text-red-600`}
            onClick={() => window.confirm("Delete this supply?") && run(() => API.delete(`/kitchen/supplies/${supply._id}`))}>
            Delete supply
          </button>
        )}
      </form>
    </Modal>
  );
}

export default function Supplies() {
  const [data, load] = useData("/kitchen/supplies");
  const [store] = useData("/kitchen/items");
  const [editing, setEditing] = useState(null);
  if (!data || !store) return <p className="text-sm text-slate-400">Loading…</p>;

  return (
    <div className="space-y-3 max-w-2xl">
      <button className={primary} onClick={() => setEditing({})}>Add supply</button>
      {!data.supplies.length && <p className="text-sm text-slate-400">No regular supplies yet.</p>}
      {data.supplies.map((s) => (
        <button key={s._id} className={`${card} w-full text-left flex justify-between gap-3`} onClick={() => setEditing(s)}>
          <span>
            <b className="text-sm">{s.item?.name}</b> from {s.source}
            <span className="block text-slate-400">
              {originOf(s.origin).label}, {s.qty} {s.item?.unit} at {s.time}, {s.days.map((d) => DAYS[d]).join(", ")}
            </span>
          </span>
          {s.paused && <Badge tone="amber">Paused</Badge>}
        </button>
      ))}
      {editing && <SupplyModal supply={editing} items={store.items} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}
