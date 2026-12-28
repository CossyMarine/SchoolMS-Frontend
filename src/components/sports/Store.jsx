// components/sports/Store.jsx — big tiles; tap one to act on it
import { useState } from "react";
import API from "../../api/axios";
import { Modal, inp, kes } from "../library/kit";
import { FormModal, useList } from "./kit";

const rules = [
  { name: "fineAmount", label: "Fine per lost or damaged unit (KES)", type: "number" },
  { name: "replacementQty", label: "Or replace with how many units? (0 = cash only)", type: "number" },
];
const withValues = (item) => rules.map((f) => ({ ...f, value: item[f.name] }));
const big = "w-full min-h-[52px] rounded-xl px-4 font-bold";

export default function Store() {
  const [items, load] = useList("/sports/items", "items");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const [modal, setModal] = useState(null);

  if (!items) return <p className="text-sm text-slate-500">Loading…</p>;

  const add = () => setModal({
    title: "Receive new item",
    fields: [
      { name: "name", label: "Item", required: true },
      { name: "size", label: "Size (optional)" },
      { name: "category", label: "Sport / category" },
      { name: "unit", label: "Unit", options: [["piece", "Piece"], ["pair", "Pair"], ["set", "Set"]] },
      { name: "qty", label: "Quantity", type: "number", required: true },
      ...rules,
      { name: "note", label: "Supplier / note" },
    ],
    onSubmit: (v) => API.post("/sports/items", v),
  });
  // the server matches name and size, so this adds to the same item
  const more = (i) => setModal({
    title: `Add stock: ${i.name} ${i.size || ""}`,
    fields: [
      { name: "qty", label: "Quantity received", type: "number", required: true },
      { name: "note", label: "Supplier / note" },
    ],
    onSubmit: (v) => API.post("/sports/items", { ...v, name: i.name, size: i.size }),
  });
  const edit = (i) => setModal({
    title: `Fine rules: ${i.name}`, fields: withValues(i),
    onSubmit: (v) => API.patch(`/sports/items/${i._id}`, v),
  });
  const adjust = (i) => setModal({
    title: `Adjust: ${i.name}`,
    fields: [
      { name: "action", label: "Action", options: [["repaired", "Repaired (back to store)"], ["written_off", "Write off"]] },
      { name: "from", label: "Write off from", show: (v) => v.action === "written_off",
        options: [["damaged", "Damaged"], ["inStore", "In store"]] },
      { name: "qty", label: "Quantity", type: "number", required: true },
      { name: "reason", label: "Reason", required: true },
    ],
    onSubmit: (v) => API.post(`/sports/items/${i._id}/adjust`, v),
  });
  const act = (fn) => { fn(open); setOpen(null); };
  const list = items.filter((i) =>
    `${i.name} ${i.size || ""} ${i.category || ""}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input className={`${inp} flex-1 !min-h-[48px] !rounded-xl`} placeholder="Search item or sport"
          value={q} onChange={(e) => setQ(e.target.value)} />
        <button onClick={add} className="shrink-0 min-h-[48px] rounded-xl bg-brand-orange px-4 text-sm font-bold text-white">
          <i className="fa-solid fa-plus mr-2" />New item
        </button>
      </div>
      {!list.length && <p className="text-sm text-slate-500">{items.length ? "No item matches." : "The store is empty."}</p>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {list.map((i) => (
          <button key={i._id} onClick={() => setOpen(i)}
            className={`rounded-2xl border-2 p-3 text-left ${
              i.inStore ? "border-slate-200 bg-white" : "border-red-500 bg-red-50"}`}>
            <span className="block text-sm font-bold">{i.name} {i.size}</span>
            <span className="block text-3xl font-extrabold">{i.inStore}</span>
            <span className="block text-xs font-semibold text-slate-500">in store</span>
            <span className="block text-xs font-bold">
              {i.issuedOut > 0 && <span className="text-amber-700">{i.issuedOut} out </span>}
              {i.damaged > 0 && <span className="text-red-600">{i.damaged} damaged</span>}
            </span>
          </button>
        ))}
      </div>

      {open && (
        <Modal title={`${open.name} ${open.size || ""}`} onClose={() => setOpen(null)}>
          <div className="space-y-2">
            <p className="text-sm text-slate-500">
              {open.category ? `${open.category} · ` : ""}Fine {kes(open.fineAmount)}
              {open.replacementQty > 0 && ` or ${open.replacementQty} ${open.unit}(s)`}
            </p>
            <button className={`${big} bg-brand-orange text-white`} onClick={() => act(more)}>Add stock</button>
            <button className={`${big} bg-brand-dark text-white`} onClick={() => act(adjust)}>Repair or write off</button>
            <button className={`${big} border border-slate-300`} onClick={() => act(edit)}>Fine rules</button>
          </div>
        </Modal>
      )}
      {modal && <FormModal {...modal} onClose={() => setModal(null)} onDone={load} />}
    </div>
  );
}
