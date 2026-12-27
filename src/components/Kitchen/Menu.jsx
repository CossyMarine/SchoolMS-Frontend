import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, Field, inp, primary, btn, oops } from "../library/kit";
import { card } from "../sports/kit";
import { useData, monday, addDays, dow, DAYS, num, newLine, readyLines, LineEditor } from "./parts";

function SlotModal({ slot, rule, dishes, onClose, onSaved }) {
  const [dishId, setDishId] = useState(slot.meal.dish?._id || "");
  const run = async (request) => {
    try { await request(); onSaved(); onClose(); }
    catch (err) { oops(err); }
  };
  const save = (body) => run(() => API.put("/kitchen/menu", { mealId: slot.meal.mealId, date: slot.date, ...body }));
  const pick = (repeat) => (dishId ? save({ dishId, repeat }) : toast.error("Choose a dish"));

  return (
    <Modal title={`${slot.meal.name} · ${slot.date}`} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Dish">
          <select className={inp} value={dishId} onChange={(e) => setDishId(e.target.value)}>
            <option value="">Choose a dish</option>
            {dishes.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </select>
        </Field>
        <button className={`${primary} w-full`} onClick={() => pick(true)}>Every {DAYS[dow(slot.date)]} from this date</button>
        <button className={`${btn} w-full`} onClick={() => pick(false)}>This date only</button>
        <button className={`${btn} w-full`} onClick={() => save({ dishId: null })}>No dish on this date</button>
        {rule && (
          <>
            <button className={`${btn} w-full`}
              onClick={() => run(() => API.patch(`/kitchen/menu/rules/${rule._id}`, { paused: !rule.paused }))}>
              {rule.paused ? "Resume" : "Pause"} weekly repeat
            </button>
            <button className={`${btn} w-full text-red-600`}
              onClick={() => run(() => API.delete(`/kitchen/menu/rules/${rule._id}`))}>Delete weekly repeat</button>
          </>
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

  const send = async (body) => {
    try {
      await (dish._id ? API.patch(`/kitchen/dishes/${dish._id}`, body) : API.post("/kitchen/dishes", body));
      onSaved();
      onClose();
    } catch (err) {
      oops(err);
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
        <button className={`${primary} w-full`} onClick={submit}>Save dish</button>
        {dish._id && <button className={`${btn} w-full text-red-600`} onClick={() => send({ isActive: false })}>Remove dish</button>}
      </div>
    </Modal>
  );
}

export default function Menu() {
  const [from, setFrom] = useState(monday());
  const [menu, reloadMenu] = useData(`/kitchen/menu?from=${from}`);
  const [dishes, reloadDishes] = useData("/kitchen/dishes");
  const [store] = useData("/kitchen/items");
  const [slot, setSlot] = useState(null);
  const [dish, setDish] = useState(null);

  if (!menu || !dishes || !store) return <p className="text-sm text-slate-400">Loading…</p>;

  const reload = () => { reloadMenu(); reloadDishes(); };
  const allPaused = menu.rules.length > 0 && menu.rules.every((r) => r.paused);
  const ruleFor = (s) => menu.rules.find((r) => r.meal === s.meal.mealId && r.weekday === dow(s.date));
  const pauseAll = () =>
    API.patch("/kitchen/menu/repeats", { paused: !allPaused }).then(reloadMenu).catch(oops);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button className={btn} onClick={() => setFrom(addDays(from, -7))}>Previous</button>
        <button className={btn} onClick={() => setFrom(monday())}>This week</button>
        <button className={btn} onClick={() => setFrom(addDays(from, 7))}>Next</button>
        <button className={primary} onClick={() => setDish({})}>New dish</button>
        {menu.rules.length > 0 && (
          <button className={btn} onClick={pauseAll}>{allPaused ? "Resume repeats" : "Pause repeats (holiday)"}</button>
        )}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {menu.days.map((d) => (
          <section key={d.date} className={card}>
            <h2 className="font-bold text-sm mb-1">{DAYS[dow(d.date)]} {d.date.slice(8)}/{d.date.slice(5, 7)}</h2>
            {d.meals.filter((m) => m.group !== "none").map((m) => (
              <button key={m.mealId} onClick={() => setSlot({ date: d.date, meal: m })}
                className="w-full flex justify-between gap-2 py-2 border-t border-slate-100 text-left">
                <span>{m.name}</span><b>{m.dish?.name || "Add dish"}</b>
              </button>
            ))}
          </section>
        ))}
      </div>

      <section className={`${card} space-y-1`}>
        <h2 className="font-bold text-sm">Shopping list for this week</h2>
        {!menu.shortages.length && <p className="text-slate-400">Nothing to buy for the planned dishes.</p>}
        {menu.shortages.map((s) => (
          <div key={s.item._id} className="flex justify-between"><span>{s.item.name}</span><b>{num(s.short)} {s.item.unit}</b></div>
        ))}
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className="font-bold text-sm">Dishes</h2>
        <div className="flex flex-wrap gap-2">
          {dishes.dishes.map((d) => <button key={d._id} className={btn} onClick={() => setDish(d)}>{d.name}</button>)}
        </div>
      </section>

      {slot && <SlotModal slot={slot} rule={ruleFor(slot)} dishes={dishes.dishes} onClose={() => setSlot(null)} onSaved={reload} />}
      {dish && <DishModal dish={dish} items={store.items} onClose={() => setDish(null)} onSaved={reload} />}
    </div>
  );
}
