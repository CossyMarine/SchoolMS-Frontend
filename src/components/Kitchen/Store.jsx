// components/Kitchen/Store.jsx — colour tiles; tap one to act on it
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, Field, inp, primary, btn, oops } from "../library/kit";
import { FormModal } from "../sports/kit";
import Receive from "./Receive";
import { useData, stockText, num } from "./parts";

const PRESETS = [["Sack", 90], ["Bag", 50], ["Bale", 24], ["Carton", 24], ["Crate", 20], ["Tray", 30], ["Dozen", 12]];
const emptyPack = { name: "", size: "" };
const big = "w-full min-h-[52px] rounded-xl px-4 font-bold";

function ItemModal({ item, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: item.name || "", unit: item.unit || "kg", reorderLevel: item.reorderLevel ?? "",
  });
  const [packs, setPacks] = useState([0, 1, 2].map((i) => item.packs?.[i] || emptyPack));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setPack = (i, patch) => setPacks(packs.map((p, x) => (x === i ? { ...p, ...patch } : p)));

  const send = async (body) => {
    setBusy(true);
    try {
      await (item._id ? API.patch(`/kitchen/items/${item._id}`, body) : API.post("/kitchen/items", body));
      toast.success("Saved");
      onSaved();
      onClose();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  const addPreset = ([name, size]) => {
    const i = packs.findIndex((p) => !p.name);
    if (i < 0) return toast.error("Clear a pack row first");
    setPack(i, { name, size });
  };

  return (
    <Modal title={item._id ? item.name : "Add food"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); send({ ...form, packs }); }}>
        <Field label="Name"><input className={inp} required value={form.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Smallest unit you issue">
            <input className={inp} required list="kitchen-units" value={form.unit} onChange={(e) => set("unit", e.target.value)} />
          </Field>
          <Field label="Warn at or below">
            <input className={inp} type="number" min="0" step="any" value={form.reorderLevel} onChange={(e) => set("reorderLevel", e.target.value)} />
          </Field>
        </div>
        <datalist id="kitchen-units">
          {["kg", "litres", "loaves", "pieces", "korogoro"].map((u) => <option key={u} value={u} />)}
        </datalist>
        <p className="text-xs font-semibold text-slate-600">Packs (optional). Tap one, then edit the size.</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => <button type="button" key={p[0]} className={btn} onClick={() => addPreset(p)}>{p[0]} {p[1]}</button>)}
        </div>
        {packs.map((p, i) => (
          <div key={i} className="grid grid-cols-2 gap-2">
            <input className={inp} placeholder="Pack name" value={p.name} onChange={(e) => setPack(i, { name: e.target.value })} />
            <input className={inp} type="number" min="0" step="any" placeholder={`${form.unit} inside`}
              value={p.size} onChange={(e) => setPack(i, { size: e.target.value })} />
          </div>
        ))}
        <button className={`${primary} w-full !py-3 !text-base`} disabled={busy}>Save food</button>
        {item._id && (
          <button type="button" className={`${btn} w-full`} disabled={busy}
            onClick={() => send({ isActive: !item.isActive })}>
            {item.isActive ? "Remove from store list" : "Restore"}
          </button>
        )}
      </form>
    </Modal>
  );
}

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

      {editing && <ItemModal item={editing} onClose={() => setEditing(null)} onSaved={load} />}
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
