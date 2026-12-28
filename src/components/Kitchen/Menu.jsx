// components/Kitchen/Menu.jsx — pick a day, tap a meal, tap a dish
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, Field, inp, primary, btn, oops } from "../library/kit";
import { useData, today, monday, addDays, dow, DAYS, num, newLine, readyLines, LineEditor } from "./parts";

const big = "min-h-[48px] rounded-xl px-4 font-bold";

function SlotModal({ date, meal, rule, dishes, onNewDish, onClose, onSaved }) {
  const [repeat, setRepeat] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (request) => {
    setBusy(true);
    try { await request(); onSaved(); onClose(); }
    catch (err) { oops(err); setBusy(false); }
  };
  const save = (dishId) => run(() => API.put("/kitchen/menu", {
    mealId: meal.mealId, date, dishId, repeat: Boolean(dishId) && repeat,
  }));

  return (
    <Modal title={`${meal.name} · ${DAYS[dow(date)]} ${date.slice(8)}/${date.slice(5, 7)}`} onClose={onClose}>
      <div className="space-y-3">
        <button role="switch" aria-checked={repeat} onClick={() => setRepeat(!repeat)}
          className="w-full min-h-[52px] flex items-center justify-between rounded-xl border border-slate-300 px-4 text-sm font-bold">
          Repeat every {DAYS[dow(date)]}
          <span className={`w-12 h-7 rounded-full p-1 ${repeat ? "bg-brand-orange" : "bg-slate-300"}`}>
            <span className={`block w-5 h-5 rounded-full bg-white transition-transform ${repeat ? "translate-x-5" : ""}`} />
          </span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          {dishes.map((d) => (
            <button key={d._id} disabled={busy} onClick={() => save(d._id)}
              className={`${big} py-2 text-sm ${
                meal.dish?._id === d._id ? "bg-brand-orange text-white" : "bg-brand-orange-light text-brand-dark"}`}>
              {d.name}
            </button>
          ))}
          <button className={`${big} text-sm border-2 border-dashed border-slate-300`} onClick={onNewDish}>
            <i className="fa-solid fa-plus mr-2" />New dish
          </button>
        </div>

        <button className={`${big} w-full border border-slate-300 text-sm`} disabled={busy} onClick={() => save(null)}>
          No dish on this date
        </button>
        {rule && (
          <div className="grid grid-cols-2 gap-2">
            <button className={`${big} border border-slate-300 text-sm`} disabled={busy}
              onClick={() => run(() => API.patch(`/kitchen/menu/rules/${rule._id}`, { paused: !rule.paused }))}>
              {rule.paused ? "Resume" : "Pause"} repeat
            </button>
            <button className={`${big} border border-slate-300 text-sm text-red-600`} disabled={busy}
              onClick={() => run(() => API.delete(`/kitchen/menu/rules/${rule._id}`))}>
              Delete repeat
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function DishModal({ dish, items, onClose, onSaved }) {
  const [name, setName] = useState(dish.name || "");
  const [lines, setLines] = useState(() => dish.per100?.length
    ? dish.per100.filter((l) => l.item).map((l) => newLine(l.item._id, l.qty))
    : [newLine()]);
  const [busy, setBusy] = useState(false);

  const send = async (body) => {
    setBusy(true);
    try {
      await (dish._id ? API.patch(`/kitchen/dishes/${dish._id}`, body) : API.post("/kitchen/dishes", body));
      onSaved();
      onClose();
    } catch (err) {
      oops(err);
      setBusy(false);
    }
  };
  const submit = () => {
    const per100 = readyLines(lines);
    if (!name.trim() || !per100) return toast.error("Enter a name and a quantity for each food");
    send({ name, per100 });
  };

  return (
    <Modal title={dish._id ? "Edit dish" : "New dish"} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Dish name"><input className={inp} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <p className="text-xs font-semibold text-slate-600">Amount per 100 students</p>
        <LineEditor items={items} lines={lines} setLines={setLines} />
        <button className={`${primary} w-full !py-3 !text-base`} disabled={busy} onClick={submit}>Save dish</button>
        {dish._id && (
          <button className={`${btn} w-full text-red-600`} disabled={busy}
            onClick={() => window.confirm("Remove this dish?") && send({ isActive: false })}>Remove dish</button>
        )}
      </div>
    </Modal>
  );
}

export default function Menu() {
  const [from, setFrom] = useState(monday());
  const [picked, setPicked] = useState(today());
  const [menu, reloadMenu] = useData(`/kitchen/menu?from=${from}`);
  const [dishes, reloadDishes] = useData("/kitchen/dishes");
  const [store] = useData("/kitchen/items");
  const [slot, setSlot] = useState(null); // mealId being changed
  const [dish, setDish] = useState(null);

  if (!menu || !dishes || !store) return <p className="text-sm text-slate-500">Loading…</p>;

  const reload = () => { reloadMenu(); reloadDishes(); };
  const day = menu.days.find((d) => d.date === picked) || menu.days[0];
  const meals = day.meals.filter((m) => m.group !== "none");
  const slotMeal = meals.find((m) => m.mealId === slot);
  const ruleFor = (mealId) => menu.rules.find((r) => r.meal === mealId && r.weekday === dow(day.date));
  const allPaused = menu.rules.length > 0 && menu.rules.every((r) => r.paused);
  const pauseAll = () =>
    API.patch("/kitchen/menu/repeats", { paused: !allPaused }).then(reloadMenu).catch(oops);
  const move = (n) => { setFrom(addDays(from, n)); setPicked(addDays(picked, n)); };
  const thisWeek = () => { setFrom(monday()); setPicked(today()); };

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between gap-2">
        <button aria-label="Previous week" className={`${big} border border-slate-300 bg-white`} onClick={() => move(-7)}>
          <i className="fa-solid fa-chevron-left" />
        </button>
        <button className={`${big} flex-1 text-sm`} onClick={thisWeek}>
          {from === monday() ? "This week" : `Week of ${from.slice(8)}/${from.slice(5, 7)} · go to today`}
        </button>
        <button aria-label="Next week" className={`${big} border border-slate-300 bg-white`} onClick={() => move(7)}>
          <i className="fa-solid fa-chevron-right" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {menu.days.map((d) => {
          const on = d.date === day.date;
          const planned = d.meals.filter((m) => m.group !== "none");
          const full = planned.length > 0 && planned.every((m) => m.dish);
          return (
            <button key={d.date} onClick={() => setPicked(d.date)} aria-pressed={on}
              aria-label={`${DAYS[dow(d.date)]} ${d.date.slice(8)}, ${full ? "all meals planned" : "meals missing"}`}
              className={`min-h-[64px] rounded-xl text-xs font-bold ${
                on ? "bg-brand-orange text-white"
                  : d.date === today() ? "bg-brand-dark text-white" : "bg-white border border-slate-200"}`}>
              {DAYS[dow(d.date)]}
              <span className="block text-lg font-extrabold">{Number(d.date.slice(8))}</span>
              <span className={`mx-auto block h-1.5 w-1.5 rounded-full ${full ? "bg-emerald-400" : "bg-slate-300"}`} />
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        {meals.map((m) => {
          const rule = ruleFor(m.mealId);
          const repeats = rule && !rule.paused && day.date >= rule.from && rule.dish === m.dish?._id;
          return (
            <button key={m.mealId} onClick={() => setSlot(m.mealId)}
              className={`w-full min-h-[76px] flex items-center justify-between gap-3 rounded-2xl p-4 text-left ${
                m.dish ? "bg-white border border-slate-200" : "border-2 border-dashed border-brand-orange bg-brand-orange-light"}`}>
              <span>
                <span className="block text-sm font-bold text-slate-500">{m.name} · {m.time}</span>
                <span className="block text-xl font-extrabold">{m.dish?.name || "Add dish"}</span>
                {repeats && <span className="text-xs font-bold text-[#D9430F]">
                  <i className="fa-solid fa-repeat mr-1" />Every {DAYS[dow(day.date)]}
                </span>}
              </span>
              <span className="text-right text-sm font-bold">{m.eaters}<span className="block font-medium text-slate-500">eating</span></span>
            </button>
          );
        })}
      </div>

      {menu.rules.length > 0 && (
        <button className={`${big} w-full border border-slate-300 bg-white text-sm`} onClick={pauseAll}>
          {allPaused ? "Resume weekly repeats" : "Pause all repeats (holiday)"}
        </button>
      )}

      {menu.shortages.length > 0 && (
        <section className="rounded-2xl bg-brand-dark p-4 text-white space-y-1">
          <h2 className="text-base font-extrabold">Shopping list for this week</h2>
          {menu.shortages.map((s) => (
            <p key={s.item._id} className="flex justify-between text-sm">
              <span>{s.item.name}</span><b>{num(s.short)} {s.item.unit}</b>
            </p>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Dishes</h2>
        <div className="flex flex-wrap gap-2">
          {dishes.dishes.map((d) => (
            <button key={d._id} className="min-h-[44px] rounded-full border border-slate-300 bg-white px-4 text-sm font-bold"
              onClick={() => setDish(d)}>{d.name}</button>
          ))}
          <button className="min-h-[44px] rounded-full bg-brand-orange px-4 text-sm font-bold text-white" onClick={() => setDish({})}>
            <i className="fa-solid fa-plus mr-2" />New dish
          </button>
        </div>
      </section>

      {slotMeal && (
        <SlotModal date={day.date} meal={slotMeal} rule={ruleFor(slotMeal.mealId)} dishes={dishes.dishes}
          onNewDish={() => { setSlot(null); setDish({}); }} onClose={() => setSlot(null)} onSaved={reload} />
      )}
      {dish && <DishModal dish={dish} items={store.items} onClose={() => setDish(null)} onSaved={reload} />}
    </div>
  );
}
