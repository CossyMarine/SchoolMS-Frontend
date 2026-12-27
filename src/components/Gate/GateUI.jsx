import { detail, day, hm } from "./gateUtils";

export const card = "bg-white rounded-3xl shadow-sm ring-1 ring-slate-200/70 p-4";
export const inp = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 focus:outline-none focus:border-brand-orange";
export const btn = "rounded-2xl bg-brand-orange hover:bg-brand-orange-hover text-white font-bold px-5 py-3 active:scale-95 transition";
export const alt = "rounded-xl bg-brand-orange-light text-brand-orange-hover font-semibold px-3 py-2 text-sm";
export const chip = "rounded-full border px-3 py-1.5 text-sm font-medium whitespace-nowrap";
const chipOn = "bg-brand-orange border-brand-orange text-white";
const chipOff = "bg-white border-slate-300 text-slate-800";

export const Title = ({ children }) => <h2 className="text-2xl font-black">{children}</h2>;
export const Empty = ({ children }) => <p className="text-sm text-slate-500 p-2">{children}</p>;

export function Field({ label, value, onChange, ...rest }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input className={`${inp} mt-1 font-normal`} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
    </label>
  );
}

export function Chips({ list, value, onChange, wrap }) {
  return (
    <div className={`flex gap-2 pb-1 ${wrap ? "flex-wrap" : "overflow-x-auto"}`}>
      {list.map((x) => (
        <button type="button" key={x} onClick={() => onChange(x)}
          className={`${chip} ${x === value ? chipOn : chipOff}`}>
          {x}
        </button>
      ))}
    </div>
  );
}

export const Avatar = ({ name }) => (
  <span className="w-11 h-11 shrink-0 grid place-items-center rounded-2xl bg-brand-orange-light text-brand-orange-hover font-black">
    {name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
  </span>
);

export function VisitorCard({ v, onOut }) {
  return (
    <button type="button" onClick={!v.out && onOut ? () => onOut(v) : undefined}
      className={`${card} !p-3 w-full text-left flex gap-3 items-center`}>
      <Avatar name={v.n} />
      <span className="flex-1 text-sm">
        <b>{v.n}</b> · Tag {v.tag}
        <small className="block text-slate-500">
          {v.phone} {v.studentName ? `visiting ${v.studentName}` : v.host} {v.car}
          <br />In {hm(v.in)}{v.out ? `, out ${hm(v.out)}` : ""}
        </small>
      </span>
      {!v.out && onOut && <b className="text-brand-orange">Tap out</b>}
    </button>
  );
}

export function LogRow({ l }) {
  return (
    <div className={`${card} !p-3 flex gap-3 text-sm`}>
      <span className={`w-2 rounded-full ${l.dir === "in" ? "bg-emerald-500" : "bg-amber-600"}`} />
      <div>
        <b>{hm(l.t)} {l.n} ({l.adm}) {l.dir.toUpperCase()}</b>
        <p className="text-slate-500">{day(l.t)}, {l.mode}, by {l.by}</p>
        <p>{detail(l)}</p>
      </div>
    </div>
  );
}
