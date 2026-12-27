import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, Field, inp, primary, btn, oops } from "../library/kit";
import { card, FormModal } from "../sports/kit";
import { useData, stockText, num } from "./parts";

const PRESETS = [["Sack", 90], ["Bag", 50], ["Bale", 24], ["Carton", 24], ["Crate", 20], ["Tray", 30], ["Dozen", 12]];
const emptyPack = { name: "", size: "" };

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
        <button className={`${primary} w-full`} disabled={busy}>Save food</button>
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

export default function Store() {
  const [data, load] = useData("/kitchen/items?all=1");
  const [q, setQ] = useState("");
  const [removed, setRemoved] = useState(false);
  const [editing, setEditing] = useState(null);
  const [action, setAction] = useState(null);

  if (!data) return <p className="text-sm text-slate-400">Loading…</p>;
  const list = data.items.filter((i) => i.isActive !== removed && i.name.toLowerCase().includes(q.toLowerCase()));
  const waste = action?.type === "waste";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input className={`${inp} !w-56`} placeholder="Search food" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className={primary} onClick={() => setEditing({})}>Add food</button>
        <button className={btn} onClick={() => setRemoved(!removed)}>{removed ? "Show current" : "Show removed"}</button>
      </div>
      {!list.length && <p className="text-sm text-slate-400">No food here yet.</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {list.map((i) => (
          <div key={i._id} className={`${card} space-y-2`}>
            <div className="flex justify-between gap-2 text-sm">
              <b>{i.name}</b>
              <b className={i.stock <= i.reorderLevel ? "text-red-600" : ""}>{stockText(i)}</b>
            </div>
            <p className="text-slate-400">{num(i.stock)} {i.unit} in total</p>
            <div className="flex flex-wrap gap-2">
              <button className={btn} onClick={() => setEditing(i)}>Edit</button>
              {i.isActive && <button className={btn} onClick={() => setAction({ type: "count", item: i })}>Count</button>}
              {i.isActive && <button className={btn} onClick={() => setAction({ type: "waste", item: i })}>Record loss</button>}
            </div>
          </div>
        ))}
      </div>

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
