import { useState } from "react";
import API from "../../api/axios";
import { Modal, btn } from "../library/kit";
import { Empty, FormModal, card, day, useList } from "./kit";

export default function ReturnHistory({ issue, onClose, onDone }) {
  const [moves, load] = useList(`/sports/moves?issue=${issue._id}`, "moves");
  const [target, setTarget] = useState(null);
  const reversed = new Set(moves?.map((m) => m.reverses).filter(Boolean));

  return (
    <>
      <Modal title={`History: ${issue.itemName} · ${issue.borrowerName}`} onClose={onClose}>
        <div className="space-y-2">
          <Empty list={moves} text="No entries." />
          {moves?.map((m) => (
            <div key={m._id} className={`${card} flex justify-between gap-3`}>
              <div className={reversed.has(m._id) ? "line-through text-slate-400" : ""}>
                <b className="capitalize">{m.type.replace("_", " ")} × {m.qty}</b>
                <p className="text-slate-500">{day(m.createdAt)} · {m.byName}{m.note && ` · ${m.note}`}</p>
              </div>
              {["returned", "damaged", "lost"].includes(m.type) && !reversed.has(m._id) &&
                <button className={`${btn} text-red-600`} onClick={() => setTarget(m)}>Reverse</button>}
            </div>
          ))}
        </div>
      </Modal>
      {target && (
        <FormModal title={`Reverse ${target.type} × ${target.qty}`} submit="Reverse"
          fields={[{ name: "reason", label: "Reason", required: true }]}
          onSubmit={(v) => API.post(`/sports/moves/${target._id}/reverse`, v)}
          onClose={() => setTarget(null)} onDone={() => { load(); onDone(); }} />
      )}
    </>
  );
}
