import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Field, inp, primary, oops } from "../library/kit";
import { useData, today, newLine, readyLines, LineEditor } from "./parts";

export default function Receive() {
  const [store, reload] = useData("/kitchen/items");
  const [supplier, setSupplier] = useState("");
  const [date, setDate] = useState(today());
  const [lines, setLines] = useState([newLine()]);
  const [busy, setBusy] = useState(false);

  if (!store) return <p className="text-sm text-slate-400">Loading…</p>;

  const submit = async (e) => {
    e.preventDefault();
    const ready = readyLines(lines);
    if (!ready) return toast.error("Add a quantity for each food");
    setBusy(true);
    try {
      await API.post("/kitchen/receive", { supplier, date, lines: ready });
      toast.success("Delivery received");
      setSupplier("");
      setLines([newLine()]);
      reload();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 max-w-2xl">
      {!store.items.length && <p className="text-sm text-slate-500">Add your foods under Store first.</p>}
      <div className="grid grid-cols-2 gap-2">
        <Field label="Supplier"><input className={inp} value={supplier} onChange={(e) => setSupplier(e.target.value)} /></Field>
        <Field label="Date"><input className={inp} type="date" max={today()} required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      <LineEditor items={store.items} lines={lines} setLines={setLines} receiving />
      <button className={`${primary} w-full`} disabled={busy}>{busy ? "Saving…" : "Receive delivery"}</button>
    </form>
  );
}
