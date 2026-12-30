// components/Kitchen/StaffMeals.jsx — everyone eats by default; tap a person to switch meals
import { useState } from "react";
import API from "../../api/axios";
import { Modal, inp, oops } from "../library/kit";
import { useData } from "./parts";

function Switch({ label, on, disabled, onClick }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={onClick}
      className="flex min-h-[52px] w-full items-center justify-between rounded-xl border border-slate-300 px-4 text-sm font-bold disabled:opacity-60">
      {label}
      <span className={`flex h-7 w-12 items-center rounded-full p-1 ${on ? "justify-end bg-brand-orange" : "bg-slate-300"}`}>
        <span className="h-5 w-5 rounded-full bg-white" />
      </span>
    </button>
  );
}

export default function StaffMeals() {
  const [data, load] = useData("/kitchen/staff-meals");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!data) return <p className="text-sm text-slate-500">Loading…</p>;
  const { meals, staff } = data;
  if (!meals.length) return <p className="text-sm text-slate-500">Add a meal under Meals first.</p>;

  const person = staff.find((s) => s._id === openId);
  const list = staff.filter((s) => `${s.fullName} ${s.title}`.toLowerCase().includes(search.trim().toLowerCase()));
  const summary = (s) => s.on.length === meals.length ? "All meals"
    : !s.on.length ? "Not eating"
    : meals.filter((m) => s.on.includes(m._id)).map((m) => m.name).join(", ");

  const save = async (on) => {
    setBusy(true);
    try {
      await API.put(`/kitchen/staff-meals/${person._id}`, { on });
      await load();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };
  const toggle = (id) => save(person.on.includes(id) ? person.on.filter((x) => x !== id) : [...person.on, id]);

  return (
    <div className="max-w-2xl space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {meals.map((m) => (
          <div key={m._id} className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="text-xs font-bold text-slate-500">{m.name}</p>
            <p className="text-2xl font-extrabold">{staff.filter((s) => s.on.includes(m._id)).length}</p>
            <p className="text-xs text-slate-500">of {staff.length} staff</p>
          </div>
        ))}
      </div>
      <input className={`${inp} !min-h-[48px] !rounded-xl`} placeholder="Search staff" value={search}
        onChange={(e) => setSearch(e.target.value)} />
      {!list.length && <p className="text-sm text-slate-500">No one matches.</p>}
      {list.map((s) => (
        <button key={s._id} onClick={() => setOpenId(s._id)}
          className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left">
          <span>
            <span className="block font-bold">{s.fullName}</span>
            <span className="block text-xs capitalize text-slate-500">{s.title}</span>
          </span>
          <span className={`text-right text-xs font-bold ${s.on.length ? "text-brand-dark" : "text-red-600"}`}>{summary(s)}</span>
        </button>
      ))}
      {person && (
        <Modal title={person.fullName} onClose={() => setOpenId(null)}>
          <div className="space-y-2">
            <Switch label="All meals" on={person.on.length === meals.length} disabled={busy}
              onClick={() => save(person.on.length === meals.length ? [] : meals.map((m) => m._id))} />
            <p className="pt-2 text-xs font-semibold text-slate-600">Or choose each meal</p>
            {meals.map((m) => (
              <Switch key={m._id} label={`${m.name} · ${m.time}`} on={person.on.includes(m._id)} disabled={busy}
                onClick={() => toggle(m._id)} />
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
