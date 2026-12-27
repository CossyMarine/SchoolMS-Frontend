// components/Kitchen/parts.jsx — shared helpers for the kitchen screens
import { useCallback, useEffect, useState } from "react";
import API from "../../api/axios";
import { inp, btn, oops } from "../library/kit";

export const today = () => new Date().toLocaleDateString("en-CA");
export const addDays = (date, n) => {
  const d = new Date(`${date}T12:00`);
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA");
};
export const dow = (date) => new Date(`${date}T12:00`).getDay();
export const monday = () => addDays(today(), -((dow(today()) + 6) % 7));
export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const GROUP_LABELS = { all: "Everyone", boarder: "Boarders", day: "Day scholars", none: "Not served" };
export const num = (n) => Math.round(Number(n || 0) * 100) / 100;

export function useData(url) {
  const [data, setData] = useState(null);
  const load = useCallback(() => API.get(url).then((r) => setData(r.data)).catch(oops), [url]);
  useEffect(() => { load(); }, [load]);
  return [data, load];
}

export const stockText = (item) => {
  const pack = item.packs?.[0];
  if (!pack || item.stock < pack.size) return `${num(item.stock)} ${item.unit}`;
  const whole = Math.floor(item.stock / pack.size);
  const rest = num(item.stock - whole * pack.size);
  return `${whole} ${pack.name}${rest ? ` + ${rest} ${item.unit}` : ""}`;
};

export const newLine = (item = "", qty = "") =>
  ({ key: Math.random().toString(36).slice(2), item, qty, pack: "", cost: "", expiry: "" });

export const baseQty = (line, item) =>
  Number(line.qty || 0) * (item?.packs?.find((p) => p.name === line.pack)?.size || 1);

// returns null if a chosen food has no quantity
export const readyLines = (lines) => {
  const chosen = lines.filter((l) => l.item);
  if (!chosen.length || chosen.some((l) => !(Number(l.qty) > 0))) return null;
  return chosen.map(({ key, ...line }) => line);
};

export function LineEditor({ items, lines, setLines, receiving = false, showStock = false }) {
  const set = (key, patch) => setLines(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  return (
    <div className="space-y-2">
      {lines.map((l) => {
        const item = items.find((i) => i._id === l.item);
        const left = item ? num(item.stock - baseQty(l, item)) : 0;
        return (
          <div key={l.key} className="border border-slate-200 rounded-lg p-3 space-y-2 bg-white">
            <div className="flex gap-2">
              <select className={inp} value={l.item} onChange={(e) => set(l.key, { item: e.target.value, pack: "" })}>
                <option value="">Choose food</option>
                {items.map((i) => (
                  <option key={i._id} value={i._id}
                    disabled={i._id !== l.item && lines.some((x) => x.item === i._id)}>{i.name}</option>
                ))}
              </select>
              <button type="button" className={btn} aria-label="Remove"
                onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>✕</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input className={inp} type="number" min="0" step="any" inputMode="decimal" placeholder="Quantity"
                value={l.qty} onChange={(e) => set(l.key, { qty: e.target.value })} />
              <select className={inp} value={l.pack} onChange={(e) => set(l.key, { pack: e.target.value })}>
                <option value="">{item?.unit || "unit"}</option>
                {item?.packs?.map((p) => <option key={p.name} value={p.name}>{p.name} ({p.size} {item.unit})</option>)}
              </select>
              {receiving && (
                <>
                  <input className={inp} type="number" min="0" step="any" placeholder="Total cost (KES)"
                    value={l.cost} onChange={(e) => set(l.key, { cost: e.target.value })} />
                  <label className="text-[11px] text-slate-500">Expiry
                    <input className={inp} type="date" value={l.expiry} onChange={(e) => set(l.key, { expiry: e.target.value })} />
                  </label>
                </>
              )}
            </div>
            {showStock && item && (
              <p className={`text-xs ${left < 0 ? "text-red-600 font-semibold" : "text-slate-500"}`}>
                {left < 0 ? `Only ${num(item.stock)} ${item.unit} in store` : `${left} ${item.unit} will remain`}
              </p>
            )}
          </div>
        );
      })}
      <button type="button" className={btn} onClick={() => setLines([...lines, newLine()])}>+ Add food</button>
    </div>
  );
}
