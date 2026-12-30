import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { inp, oops } from "../library/kit";
import { chip, big, Stepper } from "./parts";

const ORIGINS = [["bought", "Bought", "Supplier"], ["government", "Government", "Agency"], ["donation", "Donation", "Donor"]];
const round = (n) => Math.round(n * 100) / 100;
const today = () => new Date().toLocaleDateString("en-CA");

export default function Receive({ items, start, onDone, onSaved }) {
  const [picked, setPicked] = useState(() => (start ? { [start]: {} } : {}));
  const [origin, setOrigin] = useState("bought");
  const [supplier, setSupplier] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today());
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const bought = origin === "bought";
  const set = (id, patch) => setPicked((p) => ({ ...p, [id]: { ...p[id], ...patch } }));
  const drop = (id) => setPicked(({ [id]: _, ...rest }) => rest);

  const lineOf = (item) => {
    const l = { qty: 1, pack: "", mode: "total", price: "", discount: "", type: "kes", ...picked[item._id] };
    const units = Number(l.qty || 0) * (item.packs?.find((p) => p.name === l.pack)?.size || 1);
    const gross = bought ? round(Number(l.price || 0) * (l.mode === "each" ? Number(l.qty || 0) : 1)) : 0;
    const off = bought ? Number(l.discount || 0) : 0;
    const discount = round(l.type === "pct" ? (gross * off) / 100 : off);
    return { ...l, units, gross, discountKes: discount, cost: round(gross - discount) };
  };

  const chosen = items.filter((i) => picked[i._id]);
  const others = items.filter((i) => !picked[i._id] &&
    `${i.name} ${i.size} ${i.category}`.toLowerCase().includes(search.toLowerCase()));
  const total = round(chosen.reduce((sum, i) => sum + lineOf(i).cost, 0));

  const submit = async () => {
    const rows = chosen.map((item) => ({ item, l: lineOf(item) }));
    if (rows.some(({ l }) => !Number.isInteger(Number(l.qty)) || Number(l.qty) < 1))
      return toast.error("Enter a whole quantity for each item");
    if (rows.some(({ l }) => l.cost < 0 || l.discountKes < 0)) return toast.error("A discount is more than the cost");
    setBusy(true);
    try {
      const res = await API.post("/sports/deliveries", {
        origin, supplier, note, date,
        lines: rows.map(({ item, l }) => ({ item: item._id, qty: l.qty, pack: l.pack, cost: l.cost, discount: l.discountKes })),
      });
      await onSaved();
      toast.success(
        <button onClick={() => API.post(`/sports/deliveries/${res.data.batch}/reverse`)
          .then(() => { toast.info("Delivery removed"); onSaved(); }).catch(oops)}>
          Delivery received. <b>Undo</b>
        </button>, { autoClose: 10000 });
      onDone();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-4">
      <button onClick={onDone} className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold">
        <i className="fa-solid fa-arrow-left mr-2" />Back to store
      </button>
      <div className="grid grid-cols-3 gap-2">
        {ORIGINS.map(([value, label]) => (
          <button key={value} aria-pressed={origin === value} className={chip(origin === value)} onClick={() => setOrigin(value)}>{label}</button>
        ))}
      </div>

      {chosen.map((item) => {
        const l = lineOf(item);
        return (
          <div key={item._id} className="space-y-3 rounded-2xl border-2 border-brand-orange bg-white p-3">
            <div className="flex items-center justify-between">
              <p className="text-lg font-extrabold">{item.name} {item.size}</p>
              <button aria-label={`Remove ${item.name}`} className="h-11 w-11 text-slate-500" onClick={() => drop(item._id)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            {item.packs?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {[...item.packs, { name: "", size: 1 }].map((p) => (
                  <button key={p.name || "unit"} className={chip(l.pack === p.name)} onClick={() => set(item._id, { pack: p.name, price: "" })}>
                    {p.name ? `${p.name} of ${p.size}` : item.unit}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Stepper label="quantity" value={l.qty} onChange={(v) => set(item._id, { qty: v })} />
              <span className="text-sm font-bold text-slate-600">Adds {l.units} {item.unit}</span>
            </div>
            {bought && (
              <div className="space-y-2 rounded-xl bg-slate-50 p-3">
                <div className="flex gap-2">
                  <button className={chip(l.mode === "total")} onClick={() => set(item._id, { mode: "total", price: "" })}>Total cost</button>
                  <button className={chip(l.mode === "each")} onClick={() => set(item._id, { mode: "each", price: "" })}>Cost per {l.pack || item.unit}</button>
                </div>
                <input className={inp} type="number" min="0" step="any" inputMode="decimal" placeholder="KES" aria-label="Cost"
                  value={l.price} onChange={(e) => set(item._id, { price: e.target.value })} />
                <div className="flex gap-2">
                  <input className={`${inp} min-w-0 flex-1`} type="number" min="0" step="any" inputMode="decimal"
                    placeholder="Discount (optional)" aria-label="Discount" value={l.discount}
                    onChange={(e) => set(item._id, { discount: e.target.value })} />
                  <button className={chip(l.type === "kes")} onClick={() => set(item._id, { type: "kes" })}>KES</button>
                  <button className={chip(l.type === "pct")} onClick={() => set(item._id, { type: "pct" })}>%</button>
                </div>
                {l.gross > 0 && <p className={`text-sm font-bold ${l.cost < 0 ? "text-red-600" : ""}`}>You pay KES {l.cost.toLocaleString()}</p>}
              </div>
            )}
          </div>
        );
      })}

      <h2 className="text-base font-extrabold">{chosen.length ? "Add more" : "What arrived?"}</h2>
      <input className={inp} placeholder="Search item or sport" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {others.map((i) => (
          <button key={i._id} onClick={() => set(i._id, {})} className="rounded-2xl border border-slate-300 bg-white p-3 text-left">
            {i.imageUrl && <img src={i.imageUrl} alt="" loading="lazy" className="mb-2 h-16 w-full rounded-lg object-cover" />}
            <span className="block font-bold">{i.name} {i.size}</span>
            <span className="text-xs text-slate-500">{i.inStore} in store</span>
          </button>
        ))}
      </div>
      {!items.length && <p className="text-sm text-slate-500">Add your items first with New item.</p>}

      {chosen.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3">
          <label className="block text-sm font-bold">{ORIGINS.find(([v]) => v === origin)[2]} (optional)
            <input className={inp} maxLength={80} value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          </label>
          <label className="block text-sm font-bold">Receipt or note (optional)
            <input className={inp} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <label className="block text-sm font-bold">Date
            <input className={inp} type="date" max={today()} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
          {total > 0 && <p className="text-right text-lg font-extrabold">Total: KES {total.toLocaleString()}</p>}
          <button className={`${big} bg-brand-orange text-white`} disabled={busy} onClick={submit}>
            {busy ? "Saving…" : "Receive delivery"}
          </button>
        </div>
      )}
    </div>
  );
}
