import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, Field, inp, primary, kes, oops } from "./kit";

const SOURCES = [["purchase", "Purchased"], ["government", "Government donation"],
  ["donation", "Other donation"], ["existing", "Existing stock"], ["replacement", "Learner replacement"]];

export default function ReceiveStockModal({ book, onClose }) {
  const [packs, setPacks] = useState([
    { name: "Single", qty: "", unitQty: 1 }, { name: "Box", qty: "", unitQty: 20 }, { name: "Carton", qty: "", unitQty: 40 },
  ]);
  const [f, setF] = useState({ source: "purchase", unitPrice: book.purchasePrice || "", condition: "new" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setPack = (i, k, v) => setPacks(packs.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

  const bought = packs.reduce((s, p) => s + Number(p.qty) * Number(p.unitQty), 0);
  const total = bought + Number(f.freeCopies || 0);
  const buying = f.source === "purchase";
  const net = buying ? Math.max(0, bought * Number(f.unitPrice || 0) * (1 - Number(f.discountPct || 0) / 100)
    - Number(f.discountAmt || 0)) : 0;

  const save = async (e) => {
    e.preventDefault();
    if (!total) return toast.error("Enter a quantity");
    setBusy(true);
    try {
      await API.post(`/library/books/${book._id}/stock`, { ...f, packs: packs.filter((p) => Number(p.qty) > 0) });
      toast.success(`${total} copies added`);
      onClose();
    } catch (err) { oops(err); setBusy(false); }
  };

  const input = (k, label, props = {}) => (
    <Field label={label}><input className={inp} value={f[k] ?? ""} onChange={set(k)} {...props} /></Field>
  );
  const num = { type: "number", min: 0, step: "any" };

  return (
    <Modal title={`Add stock: ${book.title}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <Field label="Source">
          <select className={inp} value={f.source} onChange={set("source")}>
            {SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        {packs.map((p, i) => (
          <div key={p.name} className="grid grid-cols-2 gap-3">
            <Field label={`${p.name} quantity`}>
              <input type="number" min="0" className={inp} value={p.qty} onChange={(e) => setPack(i, "qty", e.target.value)} />
            </Field>
            {p.name !== "Single" && (
              <Field label={`Books per ${p.name.toLowerCase()}`}>
                <input type="number" min="1" className={inp} value={p.unitQty} onChange={(e) => setPack(i, "unitQty", e.target.value)} />
              </Field>
            )}
          </div>
        ))}
        <div className="grid sm:grid-cols-2 gap-3">
          {input("freeCopies", "Free copies", { type: "number", min: 0 })}
          {buying && input("unitPrice", "Price per book (KES)", num)}
          {buying && input("discountPct", "Discount %", { ...num, max: 100 })}
          {buying && input("discountAmt", "Discount amount (KES)", num)}
          {input("supplier", buying ? "Supplier" : "Donor / source name")}
          {input("reference", "Invoice / delivery note no.")}
          {input("numbers", "Existing copy numbers (optional)", { placeholder: "1-50" })}
          {input("skip", "Skip numbers", { placeholder: "12, 40-45" })}
          <Field label="Condition">
            <select className={inp} value={f.condition} onChange={set("condition")}>
              {["new", "good", "fair", "poor"].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          {input("note", "Note")}
        </div>
        <div className="bg-orange-50 rounded-lg p-3 text-sm flex flex-wrap justify-between gap-2">
          <b>{total} copies</b>
          <span>Total {kes(net)}</span>
          <span>{kes(total ? net / total : 0)} per copy</span>
        </div>
        <button disabled={busy} className={`${primary} w-full`}>{busy ? "Saving…" : "Receive stock"}</button>
      </form>
    </Modal>
  );
}
