// components/sports/Store.jsx — big tiles; tap one to act on it
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, inp, kes, oops } from "../library/kit";
import { useList, day } from "./kit";
import ItemFormModal from "./ItemFormModal";
import Receive from "./Receive";
import { chip, big, Stepper } from "./parts";

function AdjustModal({ item, onClose, onDone }) {
  const [action, setAction] = useState("repaired");
  const [from, setFrom] = useState("damaged");
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState("");
  const save = async (e) => {
    e.preventDefault();
    try {
      await API.post(`/sports/items/${item._id}/adjust`, { action, from, qty, reason });
      toast.success("Saved");
      onDone();
      onClose();
    } catch (err) {
      oops(err);
    }
  };
  const pick = (value, label, current, setter) => (
    <button type="button" className={chip(current === value)} onClick={() => setter(value)}>{label}</button>
  );
  return (
    <Modal title={`Repair or write off: ${item.name}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <div className="flex gap-2">
          {pick("repaired", "Repaired", action, setAction)}
          {pick("written_off", "Write off", action, setAction)}
        </div>
        {action === "written_off" && (
          <div className="flex gap-2">
            {pick("damaged", `Damaged (${item.damaged})`, from, setFrom)}
            {pick("inStore", `In store (${item.inStore})`, from, setFrom)}
          </div>
        )}
        <Stepper label="quantity" value={qty} onChange={setQty} />
        <input className={inp} required placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        <button className={`${big} bg-brand-orange text-white`}>Save</button>
      </form>
    </Modal>
  );
}

function Deliveries({ onClose, onChanged }) {
  const [moves, load] = useList("/sports/deliveries", "moves");
  const [asking, setAsking] = useState(null);
  const undo = async (id) => {
    try {
      await API.post(`/sports/deliveries/${id}/reverse`);
      toast.info("Removed from the store");
      setAsking(null);
      load();
      onChanged();
    } catch (err) {
      oops(err);
    }
  };
  return (
    <Modal title="Past deliveries" onClose={onClose}>
      <div className="divide-y divide-slate-100">
        {!moves && <p className="text-sm text-slate-500">Loading…</p>}
        {moves?.length === 0 && <p className="text-sm text-slate-500">No deliveries yet.</p>}
        {moves?.map((m) => (
          <div key={m._id} className={`flex items-center justify-between gap-3 py-2 ${m.reversed ? "opacity-50 line-through" : ""}`}>
            <span className="text-sm">
              <b>{m.itemName} +{m.qty}</b>
              <span className="block text-xs text-slate-500">
                {[day(m.date || m.createdAt), m.origin, m.supplier, m.cost > 0 && kes(m.cost),
                  m.discount > 0 && `discount ${kes(m.discount)}`, m.note, m.byName].filter(Boolean).join(", ")}
              </span>
            </span>
            {!m.reversed && (
              <button className="min-h-[40px] shrink-0 text-sm font-bold text-red-600"
                onClick={() => (asking === m._id ? undo(m._id) : setAsking(m._id))}>
                {asking === m._id ? "Tap to confirm" : "Undo"}
              </button>
            )}
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default function Store() {
  const [items, load] = useList("/sports/items", "items");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const [editing, setEditing] = useState(null); // {} for a new item
  const [adjusting, setAdjusting] = useState(null);
  const [receiving, setReceiving] = useState(null); // item id, or "" for any
  const [history, setHistory] = useState(false);

  if (!items) return <p className="text-sm text-slate-500">Loading…</p>;
  if (receiving !== null)
    return <Receive items={items} start={receiving} onSaved={load} onDone={() => setReceiving(null)} />;

  const act = (fn) => { fn(open); setOpen(null); };
  const list = items.filter((i) =>
    `${i.name} ${i.size || ""} ${i.category || ""}`.toLowerCase().includes(q.toLowerCase()));
  const low = (i) => i.inStore <= (i.lowLevel || 0);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button className={`${big} bg-brand-orange text-white`} onClick={() => setReceiving("")}>
          <i className="fa-solid fa-truck-ramp-box mr-2" />Add stock
        </button>
        <button className={`${big} bg-brand-dark text-white`} onClick={() => setEditing({})}>
          <i className="fa-solid fa-plus mr-2" />New item
        </button>
      </div>
      <input className={`${inp} !min-h-[48px] !rounded-xl`} placeholder="Search item or sport" value={q}
        onChange={(e) => setQ(e.target.value)} />
      {!list.length && <p className="text-sm text-slate-500">{items.length ? "No item matches." : "The store is empty."}</p>}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {list.map((i) => (
          <button key={i._id} onClick={() => setOpen(i)}
            className={`rounded-2xl border-2 p-3 text-left ${low(i) ? "border-red-500 bg-red-50" : "border-slate-200 bg-white"}`}>
            {i.imageUrl && <img src={i.imageUrl} alt="" loading="lazy" className="mb-2 h-20 w-full rounded-xl object-cover" />}
            <span className="block text-sm font-bold">{i.name} {i.size}</span>
            <span className="block text-3xl font-extrabold">{i.inStore}</span>
            <span className="block text-xs font-semibold text-slate-500">{low(i) ? "Low stock" : "in store"}</span>
            <span className="block text-xs font-bold">
              {i.issuedOut > 0 && <span className="text-amber-700">{i.issuedOut} out </span>}
              {i.damaged > 0 && <span className="text-red-600">{i.damaged} damaged</span>}
            </span>
          </button>
        ))}
      </div>
      <button className="min-h-[44px] text-sm font-bold underline" onClick={() => setHistory(true)}>Past deliveries</button>

      {open && (
        <Modal title={`${open.name} ${open.size || ""}`} onClose={() => setOpen(null)}>
          <div className="space-y-2">
            <p className="text-sm text-slate-500">
              {open.category}, fine {kes(open.fineAmount)}
              {open.replacementQty > 0 && ` or ${open.replacementQty} ${open.unit}(s)`}
            </p>
            <button className={`${big} bg-brand-orange text-white`} onClick={() => act((i) => setReceiving(i._id))}>Add stock</button>
            <button className={`${big} bg-brand-dark text-white`} onClick={() => act(setAdjusting)}>Repair or write off</button>
            <button className={`${big} border border-slate-300`} onClick={() => act(setEditing)}>Edit item</button>
          </div>
        </Modal>
      )}
      {editing && (
        <ItemFormModal item={editing._id ? editing : null} items={items} onSaved={load}
          onClose={() => setEditing(null)} onExisting={(i) => { setEditing(null); setReceiving(i._id); }} />
      )}
      {adjusting && <AdjustModal item={adjusting} onClose={() => setAdjusting(null)} onDone={load} />}
      {history && <Deliveries onClose={() => setHistory(false)} onChanged={load} />}
    </div>
  );
}
