import { useState } from "react";
import API from "../../api/axios";
import { btn, primary, kes } from "../library/kit";
import { Badge, Empty, FormModal, card, useList } from "./kit";

const rules = [
  { name: "fineAmount", label: "Fine per lost or damaged unit (KES)", type: "number" },
  { name: "replacementQty", label: "Or replace with how many units? (0 = cash only)", type: "number" },
];
const withValues = (item) => rules.map((f) => ({ ...f, value: item[f.name] }));

export default function Store() {
  const [items, load] = useList("/sports/items", "items");
  const [modal, setModal] = useState(null);

  const add = () => setModal({
    title: "Receive stock",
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

  return (
    <div className="space-y-3">
      <button onClick={add} className={primary}>+ Receive stock</button>
      <Empty list={items} text="The store is empty." />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items?.map((i) => (
          <div key={i._id} className={`${card} space-y-2`}>
            <div className="flex justify-between gap-2">
              <b>{i.name} {i.size && `· ${i.size}`}</b><Badge>{i.category}</Badge>
            </div>
            <p>In store <b className="text-emerald-700">{i.inStore}</b> · Out <b className="text-amber-700">{i.issuedOut}</b> · Damaged <b className="text-red-600">{i.damaged}</b></p>
            <p className="text-slate-500">
              Fine {kes(i.fineAmount)}{i.replacementQty > 0 && ` or ${i.replacementQty} ${i.unit}(s)`}
            </p>
            <div className="flex gap-2">
              <button onClick={() => edit(i)} className={btn}>Fine rules</button>
              <button onClick={() => adjust(i)} className={btn}>Adjust</button>
            </div>
          </div>
        ))}
      </div>
      {modal && <FormModal {...modal} onClose={() => setModal(null)} onDone={load} />}
    </div>
  );
}
