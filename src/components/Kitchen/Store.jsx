// components/Kitchen/Store.jsx — colour tiles; tap one to act on it
import { useState } from "react";
import API from "../../api/axios";
import { Modal, inp } from "../library/kit";
import { FormModal } from "../sports/kit";
import Receive from "./Receive";
import FoodFormModal from "./FoodFormModal";
import { useData, stockText, num } from "./parts";

const big = "w-full min-h-[52px] rounded-xl px-4 font-bold";

const isLow = (i) => i.stock <= i.reorderLevel;
const tone = (i) =>
  i.stock <= 0 ? "bg-red-600 border-red-600 text-white"
    : isLow(i) ? "bg-red-50 border-red-500 text-red-800"
    : "bg-white border-slate-200 text-brand-dark";

export default function Store() {
  const [data, load] = useData("/kitchen/items?all=1");
  const [q, setQ] = useState("");
  const [removed, setRemoved] = useState(false);
  const [open, setOpen] = useState(null); // food whose actions are showing
  const [editing, setEditing] = useState(null);
  const [action, setAction] = useState(null);
  const [receiving, setReceiving] = useState(null);

  if (!data) return <p className="text-sm text-slate-500">Loading…</p>;

  const back = () => { setReceiving(null); load(); };
  if (receiving) return (
    <div className="space-y-4">
      <button onClick={back} className="min-h-[48px] rounded-xl bg-white border border-slate-300 px-4 text-sm font-bold">
        <i className="fa-solid fa-arrow-left mr-2" />Back to stock
      </button>
      <Receive start={receiving} onDone={back} />
    </div>
  );

  const list = data.items
    .filter((i) => i.isActive !== removed && i.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(isLow(b)) - Number(isLow(a)) || a.name.localeCompare(b.name));
  const waste = action?.type === "waste";
  const pick = (fn) => { fn(open); setOpen(null); };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input className={`${inp} flex-1 !min-h-[48px] !rounded-xl`} placeholder="Search food" value={q}
          onChange={(e) => setQ(e.target.value)} />
        <button className="min-h-[48px] shrink-0 rounded-xl bg-brand-orange px-4 text-sm font-bold text-white"
          onClick={() => setEditing({})}>
          <i className="fa-solid fa-plus mr-2" />Add food
        </button>
      </div>

      {!list.length && <p className="text-sm text-slate-500">No food here yet.</p>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {list.map((i) => (
          <button key={i._id} onClick={() => setOpen(i)} className={`rounded-2xl border-2 p-3 text-left ${tone(i)}`}>
            {i.imageUrl && <img src={i.imageUrl} alt="" loading="lazy" className="mb-2 h-20 w-full rounded-xl object-cover" />}
            <span className="block text-sm font-bold">{i.name}</span>
            <span className="block text-2xl font-extrabold">{stockText(i)}</span>
            <span className="block text-xs font-semibold">
              {i.stock <= 0 ? "Finished" : isLow(i) ? "Low" : `${num(i.stock)} ${i.unit}`}
            </span>
          </button>
        ))}
      </div>

      <button className="min-h-[44px] text-sm font-bold underline" onClick={() => setRemoved(!removed)}>
        {removed ? "Show current foods" : "Show removed foods"}
      </button>

      {open && (
        <Modal title={`${open.name} · ${stockText(open)}`} onClose={() => setOpen(null)}>
          <div className="space-y-2">
            {open.isActive && (
              <>
                <button className={`${big} bg-brand-orange text-white`} onClick={() => pick((i) => setReceiving(i._id))}>
                  Receive delivery
                </button>
                <button className={`${big} bg-brand-dark text-white`} onClick={() => pick((item) => setAction({ type: "count", item }))}>
                  Count stock
                </button>
                <button className={`${big} border-2 border-red-500 text-red-700`} onClick={() => pick((item) => setAction({ type: "waste", item }))}>
                  Record loss
                </button>
              </>
            )}
            <button className={`${big} border border-slate-300`} onClick={() => pick(setEditing)}>
              {open.isActive ? "Edit food" : "Edit or restore"}
            </button>
          </div>
        </Modal>
      )}

      {editing && <FoodFormModal item={editing} onClose={() => setEditing(null)} onSaved={load} />}
      {action && (
        <FormModal
          title={`${waste ? "Record loss" : "Stock count"}: ${action.item.name}`}
          fields={[
            { name: "amount", label: `${waste ? "Amount lost" : "Amount counted"} (${action.item.unit})`, type: "number", step: "any", required: true },
            { name: "reason", label: "Reason", required: true },
          ]}
          onSubmit={(v) => API.post(`/kitchen/items/${action.item._id}/${action.type}`,
            { [waste ? "qty" : "counted"]: v.amount, reason: v.reason })}
          onClose={() => setAction(null)}
          onDone={load}
        />
      )}
    </div>
  );
}
