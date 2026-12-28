// components/Kitchen/Receive.jsx — tap the foods that arrived, set how many
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { inp, oops } from "../library/kit";
import { useData, today, num, stockText } from "./parts";

const big = "min-h-[48px] rounded-xl px-4 font-bold disabled:opacity-60";

export default function Receive({ start, onDone }) {
  const [store, reload] = useData("/kitchen/items");
  const [moves, reloadMoves] = useData("/kitchen/moves?type=receive");
  const [picked, setPicked] = useState(() => (start ? { [start]: {} } : {}));
  const [supplier, setSupplier] = useState("");
  const [date, setDate] = useState(today());
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState(null); // batch id of the last delivery
  const [busy, setBusy] = useState(false);

  if (!store) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!store.items.length) return <p className="text-sm text-slate-500">Add your foods under Store first.</p>;

  const suppliers = [...new Set((moves?.moves || []).map((m) => m.supplier).filter(Boolean))].slice(0, 6);
  const chosen = store.items.filter((i) => picked[i._id]);
  const others = store.items.filter((i) => !picked[i._id] && i.name.toLowerCase().includes(search.toLowerCase()));

  // a food starts at 1 of its first pack
  const lineOf = (item) => ({
    qty: 1, pack: item.packs?.[0]?.name || "", cost: "", expiry: "", ...picked[item._id],
  });
  const set = (id, patch) => setPicked((p) => ({ ...p, [id]: { ...p[id], ...patch } }));
  const drop = (id) => setPicked(({ [id]: _, ...rest }) => rest);

  const submit = async () => {
    const lines = chosen.map((i) => ({ item: i._id, ...lineOf(i) }));
    if (lines.some((l) => !(Number(l.qty) > 0))) return toast.error("Add a quantity for each food");
    setBusy(true);
    try {
      const res = await API.post("/kitchen/receive", { supplier, date, lines });
      setSaved(res.data.batch);
      setPicked({});
      setSupplier("");
      reload();
      reloadMoves();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    setBusy(true);
    try {
      await API.post(`/kitchen/batches/${saved}/reverse`);
      setSaved(null);
      toast.info("Delivery removed");
      reload();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  if (saved) return (
    <div className="max-w-2xl rounded-2xl bg-brand-dark p-5 text-white space-y-3">
      <p className="text-xl font-extrabold"><i className="fa-solid fa-circle-check mr-2" />Delivery received</p>
      <div className="grid grid-cols-2 gap-2">
        <button className={`${big} border-2 border-white`} disabled={busy} onClick={undo}>Undo</button>
        <button className={`${big} bg-brand-orange`} onClick={() => (onDone ? onDone() : setSaved(null))}>
          {onDone ? "Done" : "Receive more"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 max-w-2xl">
      {chosen.map((item) => {
        const l = lineOf(item);
        const size = item.packs?.find((p) => p.name === l.pack)?.size || 1;
        const qty = Number(l.qty) || 0;
        return (
          <div key={item._id} className="rounded-2xl border-2 border-brand-orange bg-white p-3 space-y-3">
            <div className="flex justify-between items-center">
              <p className="text-lg font-extrabold">{item.name}</p>
              <button aria-label={`Remove ${item.name}`} className="h-11 w-11 text-slate-500" onClick={() => drop(item._id)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            {item.packs?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {[...item.packs, { name: "", size: 1 }].map((p) => (
                  <button key={p.name || "unit"} aria-pressed={l.pack === p.name}
                    onClick={() => set(item._id, { pack: p.name })}
                    className={`min-h-[44px] rounded-xl px-4 text-sm font-bold ${
                      l.pack === p.name ? "bg-brand-dark text-white" : "border border-slate-300"}`}>
                    {p.name ? `${p.name} (${p.size})` : item.unit}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2">
              <button aria-label="One less" className={`${big} w-16 bg-brand-orange-light text-2xl`}
                onClick={() => set(item._id, { qty: Math.max(0, num(qty - 1)) })}>−</button>
              <input type="number" min="0" step="any" inputMode="decimal" aria-label="Quantity" value={l.qty}
                onChange={(e) => set(item._id, { qty: e.target.value })}
                className="flex-1 min-w-0 min-h-[48px] rounded-xl border border-slate-300 text-center text-3xl font-extrabold" />
              <button aria-label="One more" className={`${big} w-16 bg-brand-orange-light text-2xl`}
                onClick={() => set(item._id, { qty: num(qty + 1) })}>+</button>
            </div>
            <p className="text-sm font-bold text-slate-600">Adds {num(qty * size)} {item.unit}</p>
            <details>
              <summary className="cursor-pointer py-2 text-sm font-bold underline">Cost and expiry</summary>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-semibold text-slate-600">Total cost (KES)
                  <input className={inp} type="number" min="0" step="any" value={l.cost}
                    onChange={(e) => set(item._id, { cost: e.target.value })} />
                </label>
                <label className="text-xs font-semibold text-slate-600">Expiry
                  <input className={inp} type="date" value={l.expiry}
                    onChange={(e) => set(item._id, { expiry: e.target.value })} />
                </label>
              </div>
            </details>
          </div>
        );
      })}

      <div className="space-y-2">
        <h2 className="text-base font-extrabold">{chosen.length ? "Add more" : "What arrived?"}</h2>
        {store.items.length > 8 && (
          <input className={inp} placeholder="Search food" value={search} onChange={(e) => setSearch(e.target.value)} />
        )}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {others.map((i) => (
            <button key={i._id} onClick={() => set(i._id, {})}
              className="min-h-[64px] rounded-2xl border border-slate-300 bg-white p-3 text-left">
              <span className="block font-bold"><i className="fa-solid fa-plus mr-2 text-brand-orange" />{i.name}</span>
              <span className="text-xs text-slate-500">{stockText(i)} in store</span>
            </button>
          ))}
        </div>
      </div>

      {chosen.length > 0 && (
        <div className="space-y-3 rounded-2xl bg-white border border-slate-200 p-3">
          <label className="block text-sm font-bold">Supplier (optional)
            <input className={inp} value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          </label>
          {suppliers.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {suppliers.map((s) => (
                <button key={s} onClick={() => setSupplier(s)} aria-pressed={supplier === s}
                  className={`min-h-[40px] rounded-full px-4 text-sm font-bold ${
                    supplier === s ? "bg-brand-dark text-white" : "border border-slate-300"}`}>{s}</button>
              ))}
            </div>
          )}
          <label className="block text-sm font-bold">Date
            <input className={inp} type="date" max={today()} value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
          <button className={`${big} w-full bg-brand-orange text-white text-lg`} disabled={busy} onClick={submit}>
            {busy ? "Saving…" : `Receive ${chosen.length} ${chosen.length === 1 ? "food" : "foods"}`}
          </button>
        </div>
      )}
    </div>
  );
}
