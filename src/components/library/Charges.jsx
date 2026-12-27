import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import BorrowerPicker from "./BorrowerPicker";
import { Modal, Field, inp, primary, btn, kes, oops } from "./kit";

export default function Charges() {
  const [charges, setCharges] = useState([]);
  const [status, setStatus] = useState("");
  const [f, setF] = useState(null);

  const load = useCallback(() => API.get("/library/charges", { params: { status } })
    .then((r) => setCharges(r.data.charges)).catch(oops), [status]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    try {
      if (f.mode === "add") {
        if (!f.who.length) return toast.error("Select a borrower");
        await API.post("/library/charges", { ...f, borrowerType: f.type, borrowerId: f.who[0]._id });
      } else {
        await API.patch(`/library/charges/${f.id}`, { ...f, waive: f.mode === "waive" });
      }
      toast.success("Saved"); setF(null); load();
    } catch (err) { oops(err); }
  };
  const input = (k, label, props) => (
    <Field label={label}><input className={inp} value={f[k] || ""} onChange={set(k)} {...props} /></Field>
  );

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm">
      <div className="p-4 border-b flex flex-wrap gap-2 items-center justify-between">
        <h3 className="text-lg font-bold">Library charges</h3>
        <select className={`${inp} !w-auto`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option>
          {["unpaid", "partial", "paid", "waived"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <button className={primary} onClick={() => setF({ mode: "add", who: [], type: "student", reason: "overdue" })}>Add charge</button>
      </div>
      <div className="divide-y divide-slate-100">
        {charges.map((c) => (
          <div key={c._id} className="p-4 flex flex-wrap items-center gap-2 text-sm">
            <div className="flex-1 min-w-[12rem]">
              <b>{c.name}</b>
              <p className="text-xs text-slate-500 capitalize">{[c.reason, c.bookTitle, c.copyCode, c.status].filter(Boolean).join(" · ")}</p>
            </div>
            <span className="text-xs">{kes(c.paid)} of {kes(c.amount)}</span>
            {["unpaid", "partial"].includes(c.status) && (
              <>
                <button className={btn} onClick={() => setF({ mode: "pay", id: c._id, method: "Cash" })}>Pay</button>
                <button className={btn} onClick={() => setF({ mode: "waive", id: c._id })}>Waive</button>
              </>
            )}
          </div>
        ))}
        {!charges.length && <p className="p-6 text-center text-sm text-slate-400">No charges</p>}
      </div>
      {f && (
        <Modal title={{ add: "Add charge", pay: "Record payment", waive: "Waive charge" }[f.mode]} onClose={() => setF(null)}>
          <form onSubmit={save} className="space-y-3">
            {f.mode === "add" && (
              <>
                <BorrowerPicker single selected={f.who} onChange={(who, type) => setF((x) => ({ ...x, who, type }))} />
                <Field label="Reason">
                  <select className={inp} value={f.reason} onChange={set("reason")}>
                    {["overdue", "damaged", "lost", "stolen", "other"].map((r) => <option key={r}>{r}</option>)}
                  </select>
                </Field>
                {input("amount", "Amount (KES)", { type: "number", min: 1, required: true })}
                {input("note", "Note")}
              </>
            )}
            {f.mode === "pay" && (
              <>
                {input("payment", "Amount paid (KES)", { type: "number", min: 1, required: true })}
                {input("method", "Method")}
                {input("reference", "Receipt / M-Pesa reference")}
              </>
            )}
            {f.mode === "waive" && input("reason", "Reason for waiving", { required: true })}
            <button className={`${primary} w-full`}>Save</button>
          </form>
        </Modal>
      )}
    </section>
  );
}
