// components/Kitchen/Receive.jsx — tap the foods that arrived, set how many
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { inp, oops } from "../library/kit";
import { useData, today, num, stockText } from "./parts";
import { ORIGINS, originOf } from "./origins";

const big = "min-h-[48px] rounded-xl px-4 font-bold disabled:opacity-60";
const seg = (on) => `min-h-[40px] rounded-lg px-3 text-sm font-bold ${
  on ? "bg-brand-dark text-white" : "border border-slate-300 bg-white"}`;
const DAY_SETS = [["Every day", [0, 1, 2, 3, 4, 5, 6]], ["Mon to Fri", [1, 2, 3, 4, 5]]];
const sameDays = (a, b) => [...a].sort().join() === [...b].sort().join();

export default function Receive({ start, onDone }) {
  const [store, reload] = useData("/kitchen/items");
  const [moves, reloadMoves] = useData("/kitchen/moves?type=receive");
  const [plan, reloadPlan] = useData("/kitchen/supplies");
  const [picked, setPicked] = useState(() => (start ? { [start]: {} } : {}));
  const [origin, setOrigin] = useState("bought");
  const [supplier, setSupplier] = useState("");
  const [date, setDate] = useState(today());
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState(null); // batch id of the last delivery
  const [busy, setBusy] = useState(false);

  if (!store || !plan) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!store.items.length) return <p className="text-sm text-slate-500">Add your foods under Store first.</p>;

  const bought = origin === "bought";
  const suppliers = [...new Set((moves?.moves || [])
    .filter((m) => (m.origin || "bought") === origin)
    .map((m) => m.supplier).filter(Boolean))].slice(0, 6);
  const chosen = store.items.filter((i) => picked[i._id]);
  const others = store.items.filter((i) => !picked[i._id] && i.name.toLowerCase().includes(search.toLowerCase()));
  const expected = (item) => plan.supplies.find((s) => s.item?._id === item._id && (s.origin || "bought") === origin);

  // a food starts at 1 of its first pack; a saved pack price fills in the cost per pack
  const lineOf = (item) => {
    const line = {
      qty: 1, pack: item.packs?.[0]?.name || "", expiry: "", discount: "", discountType: "kes",
      ...picked[item._id],
    };
    const pack = item.packs?.find((p) => p.name === line.pack);
    const mode = line.mode ?? (pack?.price ? "each" : "total");
    const price = line.price ?? (mode === "each" ? pack?.price || "" : "");
    const gross = bought ? num(Number(price || 0) * (mode === "each" ? Number(line.qty || 0) : 1)) : 0;
    const off = Number(line.discount || 0);
    const discount = bought ? num(line.discountType === "pct" ? (gross * off) / 100 : off) : 0;
    const supply = expected(item);
    const daily = line.daily ?? {
      on: !!supply && !supply.paused, days: supply?.days || [1, 2, 3, 4, 5], time: supply?.time || "06:00",
    };
    return { ...line, size: pack?.size || 1, mode, price, gross, discountKes: discount, cost: num(gross - discount), daily };
  };
  const set = (id, patch) => setPicked((p) => ({ ...p, [id]: { ...p[id], ...patch } }));
  const drop = (id) => setPicked(({ [id]: _, ...rest }) => rest);
  const chooseOrigin = (value) => {
    setOrigin(value);
    setSupplier("");
    // the expected-daily setting belongs to one source
    setPicked((p) => Object.fromEntries(Object.entries(p).map(([id, { daily, ...line }]) => [id, line])));
  };

  // save the daily setting only for foods where it was touched
  const saveDaily = async (item, line) => {
    if (!picked[item._id]?.daily) return;
    const supply = expected(item);
    const { on, days, time } = line.daily;
    if (!on && !supply) return;
    const body = {
      item: item._id, origin, days, time, paused: !on,
      qty: on ? num(Number(line.qty) * line.size) : supply.qty,
      source: supplier.trim() || supply?.source || originOf(origin).label,
    };
    await (supply ? API.put(`/kitchen/supplies/${supply._id}`, body) : API.post("/kitchen/supplies", body));
  };

  const submit = async () => {
    const rows = chosen.map((item) => ({ item, line: lineOf(item) }));
    if (rows.some(({ line }) => !(Number(line.qty) > 0))) return toast.error("Add a quantity for each food");
    const over = rows.find(({ line }) => line.discountKes < 0 || line.cost < 0);
    if (over) return toast.error(`${over.item.name}: the discount is more than the cost`);
    setBusy(true);
    try {
      // daily settings first, so this delivery counts as today's expected one
      for (const { item, line } of rows) await saveDaily(item, line);
      const lines = rows.map(({ item, line }) => ({
        item: item._id, qty: line.qty, pack: line.pack, expiry: line.expiry,
        cost: line.cost, discount: line.discountKes,
      }));
      const res = await API.post("/kitchen/receive", { origin, supplier, date, lines });
      setSaved(res.data.batch);
      setPicked({});
      setOrigin("bought");
      setSupplier("");
      reload();
      reloadMoves();
    } catch (err) {
      oops(err);
    } finally {
      reloadPlan();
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

  const total = chosen.reduce((sum, item) => sum + lineOf(item).cost, 0);

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="space-y-2">
        <h2 className="text-base font-extrabold">Where is it from?</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {ORIGINS.map((o) => (
            <button key={o.value} aria-pressed={origin === o.value} onClick={() => chooseOrigin(o.value)}
              className={`${big} text-sm ${origin === o.value ? "bg-brand-dark text-white" : "border border-slate-300 bg-white"}`}>
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {chosen.map((item) => {
        const l = lineOf(item);
        const qty = Number(l.qty) || 0;
        const unitName = l.pack || item.unit;
        const setDaily = (patch) => set(item._id, { daily: { ...l.daily, ...patch } });
        return (
          <div key={item._id} className="rounded-2xl border-2 border-brand-orange bg-white p-3 space-y-3">
            <div className="flex justify-between items-center">
              <p className="text-lg font-extrabold">{item.name}</p>
              <button aria-label={`Remove ${item.name}`} className="h-11 w-11 text-slate-500" onClick={() => drop(item._id)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            {item.packs?.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {[...item.packs, { name: "", size: 1 }].map((p) => {
                  const img = p.imageUrl || item.imageUrl;
                  return (
                    <button key={p.name || "unit"} aria-pressed={l.pack === p.name}
                      onClick={() => set(item._id, { pack: p.name, mode: undefined, price: undefined })}
                      className={`min-h-[56px] rounded-xl p-2 text-sm font-bold ${
                        l.pack === p.name ? "bg-brand-dark text-white" : "border border-slate-300"}`}>
                      {img && <img src={img} alt="" className="mb-1 h-16 w-full rounded-lg object-cover" />}
                      <span className="block">{p.name || item.unit}</span>
                      {p.name && <span className="block text-xs font-semibold opacity-75">{p.size} {item.unit}</span>}
                    </button>
                  );
                })}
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
            <p className="text-sm font-bold text-slate-600">Adds {num(qty * l.size)} {item.unit}</p>

            {bought && (
              <div className="space-y-2 rounded-xl bg-slate-50 p-3">
                <div className="flex gap-2">
                  <button className={seg(l.mode === "total")} onClick={() => set(item._id, { mode: "total", price: "" })}>Total cost</button>
                  <button className={seg(l.mode === "each")} onClick={() => set(item._id, { mode: "each", price: undefined })}>Cost per {unitName}</button>
                </div>
                <input className={inp} type="number" min="0" step="any" inputMode="decimal" placeholder="KES"
                  aria-label={l.mode === "each" ? `Cost per ${unitName}` : "Total cost"} value={l.price}
                  onChange={(e) => set(item._id, { mode: l.mode, price: e.target.value })} />
                <div className="flex gap-2">
                  <input className={`${inp} min-w-0 flex-1`} type="number" min="0" step="any" inputMode="decimal"
                    placeholder="Discount (optional)" aria-label="Discount" value={l.discount}
                    onChange={(e) => set(item._id, { discount: e.target.value })} />
                  <button className={seg(l.discountType === "kes")} onClick={() => set(item._id, { discountType: "kes" })}>KES</button>
                  <button className={seg(l.discountType === "pct")} onClick={() => set(item._id, { discountType: "pct" })}>%</button>
                </div>
                {l.gross > 0 && (
                  <p className={`text-sm font-bold ${l.cost < 0 ? "text-red-600" : "text-brand-dark"}`}>
                    You pay KES {l.cost.toLocaleString()}
                    {l.discountKes > 0 && <span className="font-medium text-slate-500"> (KES {l.gross.toLocaleString()} less {l.discountKes.toLocaleString()})</span>}
                  </p>
                )}
              </div>
            )}

            <label className="block text-xs font-semibold text-slate-600">Expiry (optional)
              <input className={inp} type="date" value={l.expiry} onChange={(e) => set(item._id, { expiry: e.target.value })} />
            </label>

            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <button type="button" role="switch" aria-checked={l.daily.on} onClick={() => setDaily({ on: !l.daily.on })}
                className="flex min-h-[40px] w-full items-center justify-between text-sm font-bold">
                Expected daily
                <span className={`flex h-7 w-12 items-center rounded-full p-1 ${l.daily.on ? "justify-end bg-brand-orange" : "bg-slate-300"}`}>
                  <span className="h-5 w-5 rounded-full bg-white" />
                </span>
              </button>
              {l.daily.on && (
                <div className="flex flex-wrap items-center gap-2">
                  {DAY_SETS.map(([label, days]) => (
                    <button key={label} className={seg(sameDays(l.daily.days, days))} onClick={() => setDaily({ days })}>{label}</button>
                  ))}
                  <input type="time" aria-label="Expected time" className={`${inp} !w-32`} value={l.daily.time}
                    onChange={(e) => e.target.value && setDaily({ time: e.target.value })} />
                </div>
              )}
            </div>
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
              {i.imageUrl && <img src={i.imageUrl} alt="" loading="lazy" className="mb-2 h-16 w-full rounded-lg object-cover" />}
              <span className="block font-bold"><i className="fa-solid fa-plus mr-2 text-brand-orange" />{i.name}</span>
              <span className="text-xs text-slate-500">{stockText(i)} in store</span>
            </button>
          ))}
        </div>
      </div>

      {chosen.length > 0 && (
        <div className="space-y-3 rounded-2xl bg-white border border-slate-200 p-3">
          <label className="block text-sm font-bold">{originOf(origin).from} (optional)
            <input className={inp} maxLength={80} value={supplier} onChange={(e) => setSupplier(e.target.value)} />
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
          {bought && total > 0 && (
            <p className="text-right text-lg font-extrabold">Delivery total: KES {num(total).toLocaleString()}</p>
          )}
          <button className={`${big} w-full bg-brand-orange text-white text-lg`} disabled={busy} onClick={submit}>
            {busy ? "Saving…" : `Receive ${chosen.length} ${chosen.length === 1 ? "food" : "foods"}`}
          </button>
        </div>
      )}
    </div>
  );
}
