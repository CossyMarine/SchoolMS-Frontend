export const chip = (on) => `min-h-[40px] rounded-full px-4 text-sm font-bold ${
  on ? "bg-brand-dark text-white" : "border border-slate-300 bg-white"}`;
export const big = "min-h-[52px] w-full rounded-xl px-4 font-bold disabled:opacity-60";

export function Stepper({ value, onChange, label }) {
  const step = (by) => onChange(Math.max(0, (Number(value) || 0) + by));
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label={`Lower ${label}`} onClick={() => step(-1)}
        className="h-11 w-11 rounded-xl bg-slate-100 text-xl font-bold">−</button>
      <input type="number" min="0" inputMode="numeric" aria-label={label} value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-20 rounded-xl border border-slate-300 text-center text-lg font-extrabold" />
      <button type="button" aria-label={`Raise ${label}`} onClick={() => step(1)}
        className="h-11 w-11 rounded-xl bg-slate-100 text-xl font-bold">+</button>
    </div>
  );
}
