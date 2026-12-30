// components/Kitchen/Issue.jsx — the full form, opened from Today
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Field, inp, primary, btn, oops } from "../library/kit";
import { card } from "../sports/kit";
import { useData, today, newLine, baseQty, readyLines, LineEditor, GROUP_LABELS } from "./parts";
import { mealFood } from "./mealPlan";

const studentsIn = (classes, group, ids) =>
  group === "none" ? 0 : classes
    .filter((c) => !ids.length || ids.includes(c.classId))
    .reduce((n, c) => n + (group === "all" ? c.boarder + c.day + c.unmarked : c[group]), 0);

const chip = (on) =>
  `px-4 py-2.5 rounded-xl text-sm font-bold border ${on ? "bg-brand-orange border-brand-orange text-white" : "bg-white border-slate-300"}`;

const Stepper = ({ label, value, onChange }) => (
  <div className="text-xs font-semibold text-slate-600">
    <span>{label}</span>
    <div className="flex items-center gap-1 mt-1">
      <button type="button" className={btn} onClick={() => onChange(Math.max(0, value - 1))}>−</button>
      <input className={`${inp} !w-20 text-center`} type="number" min="0" value={value}
        onChange={(e) => onChange(Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
      <button type="button" className={btn} onClick={() => onChange(value + 1)}>+</button>
    </div>
  </div>
);

const fresh = { mealId: null, group: null, classes: [], staff: null, extras: 0, away: 0, issuedTo: "" };

export default function Issue({ start, onDone }) {
  const [date, setDate] = useState(today());
  const [head] = useData(`/kitchen/headcount?date=${date}`);
  const [menu] = useData(`/kitchen/menu?from=${date}`);
  const [store, reloadStore] = useData("/kitchen/items");
  const [form, setForm] = useState(() => ({
    ...fresh, mealId: start?.mealId || null, group: start?.group || null,
    staff: start?.staff ?? null, extras: start?.extras || 0, away: start?.away || 0,
  }));
  const [lines, setLines] = useState(() => start?.lines || [newLine()]);
  const [busy, setBusy] = useState(false);

  if (!head || !menu || !store) return <p className="text-sm text-slate-500">Loading…</p>;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const meal = head.meals.find((m) => m._id === form.mealId)
    || head.meals.find((m) => m.name === "Lunch") || head.meals[0];
  if (!meal) return <p className="text-sm text-slate-500">Add a meal under Plan, then Meals.</p>;

  const planned = menu.days[0]?.meals.find((m) => m.mealId === meal._id);
  const staff = form.staff ?? planned?.staffEaters ?? 0;
  const usual = meal.defaultGroup === "none" && !planned?.staffEaters ? "all" : meal.defaultGroup;
  const group = form.group || (head.showChooser || usual === "none" ? usual : "all");
  const students = studentsIn(head.classes, group, form.classes);
  const studentPlates = Math.max(0, students + form.extras - form.away);
  const eaters = students + staff + form.extras - form.away;
  const food = mealFood(planned, studentPlates, staff);
  const groups = head.showChooser ? ["boarder", "day", "all", "none"] : ["all", "none"];
  const groupLabel = (g) => g === "none" ? "No students"
    : !head.showChooser ? "Students" : GROUP_LABELS[g];

  const useMenu = () => setLines(food.lines.map((l) => newLine(l.item._id, l.qty)));

  const toggleClass = (id) => set({
    classes: form.classes.includes(id) ? form.classes.filter((x) => x !== id) : [...form.classes, id],
  });

  const submit = async () => {
    const ready = readyLines(lines);
    if (!ready) return toast.error("Add a quantity for each food");
    if (eaters <= 0) return toast.error("No one is down to eat this meal");
    const tooMuch = lines.find((l) => {
      const item = store.items.find((i) => i._id === l.item);
      return item && baseQty(l, item) > item.stock;
    });
    if (tooMuch) return toast.error("Some amounts are more than the store has");
    if (!window.confirm(`Issue food for ${meal.name} on ${date}, ${eaters} people?`)) return;
    setBusy(true);
    try {
      await API.post("/kitchen/issue", {
        date, mealId: meal._id, group, classes: form.classes, staff, extras: form.extras,
        away: form.away, issuedTo: form.issuedTo, lines: ready,
        once: Boolean(start?.once && meal._id === start.mealId && date === today()),
      });
      toast.success("Food issued");
      if (onDone) return onDone();
      setForm(fresh);
      setLines([newLine()]);
      reloadStore();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <section className={`${card} space-y-3`}>
        <Field label="Date">
          <input className={inp} type="date" max={today()} value={date}
            onChange={(e) => { if (e.target.value) { setDate(e.target.value); set({ group: null, staff: null }); } }} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {head.meals.map((m) => (
            <button key={m._id} className={chip(m._id === meal._id)}
              onClick={() => { set({ mealId: m._id, group: null, staff: null }); setLines([newLine()]); }}>
              {m.name}
            </button>
          ))}
        </div>
      </section>

      <section className={`${card} space-y-3`}>
        <h2 className="font-bold text-sm">Who is eating?</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {groups.map((g) => (
            <button key={g} aria-pressed={group === g} onClick={() => set({ group: g })}
              className={`rounded-xl border-2 p-3 text-center ${group === g ? "border-brand-orange bg-brand-orange-light" : "border-slate-200"}`}>
              <span className="block text-[11px] font-semibold text-slate-600">{groupLabel(g)}</span>
              <b className="text-2xl">{studentsIn(head.classes, g, form.classes)}</b>
            </button>
          ))}
        </div>
        {head.showChooser && head.totals.unmarked > 0 && (
          <p className="bg-amber-50 text-amber-800 rounded-lg p-2">
            {head.totals.unmarked} learners are not marked as boarder or day. They count only under Everyone.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button className={chip(!form.classes.length)} onClick={() => set({ classes: [] })}>All classes</button>
          {head.classes.map((c) => (
            <button key={c.classId} className={chip(form.classes.includes(c.classId))}
              onClick={() => toggleClass(c.classId)}>{c.name}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-4">
          <Stepper label="Staff" value={staff} onChange={(v) => set({ staff: v })} />
          <Stepper label="Visitors" value={form.extras} onChange={(extras) => set({ extras })} />
          <Stepper label="Students away" value={form.away} onChange={(away) => set({ away })} />
        </div>
        <p className="text-sm">Cooking for <b className="text-2xl text-brand-orange">{eaters}</b></p>
      </section>

      <section className="space-y-3">
        {food.lines.length > 0 && (
          <button className={btn} onClick={useMenu}>
            Fill from menu for {studentPlates + staff}
          </button>
        )}
        <LineEditor items={store.items} lines={lines} setLines={setLines} showStock />
        <Field label="Issued to (cook)">
          <input className={inp} value={form.issuedTo} onChange={(e) => set({ issuedTo: e.target.value })} />
        </Field>
        <button className={`${primary} w-full !py-3 !text-base`} disabled={busy} onClick={submit}>
          {busy ? "Saving…" : "Issue food"}
        </button>
      </section>
    </div>
  );
}
