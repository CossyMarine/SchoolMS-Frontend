import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Field, inp, primary, btn, oops } from "../library/kit";
import { card } from "../sports/kit";
import { useData, GROUP_LABELS } from "./parts";

function MealRow({ meal, mode, onSaved }) {
  const [v, setV] = useState({
    name: meal.name || "", time: meal.time || "16:00",
    group: meal.group || "all", weekendGroup: meal.weekendGroup || "boarder",
  });
  const set = (k, value) => setV((old) => ({ ...old, [k]: value }));
  // day or boarding schools only choose whether the meal is served
  const choices = mode === "both" ? ["all", "boarder", "day", "none"] : ["all", "none"];
  const shown = (g) => {
    if (mode === "both") return g;
    const served = g !== "none" && g !== (mode === "day" ? "boarder" : "day");
    return served ? "all" : "none";
  };
  const label = (g) => (mode !== "both" && g === "all" ? "Served" : GROUP_LABELS[g]);

  const send = async (request) => {
    try { await request(); toast.success("Saved"); onSaved(); }
    catch (err) { oops(err); }
  };
  const save = async (e) => {
    e.preventDefault();
    await send(() => (meal._id ? API.patch(`/kitchen/meals/${meal._id}`, v) : API.post("/kitchen/meals", v)));
  };

  return (
    <form onSubmit={save} className={`${card} grid grid-cols-2 md:grid-cols-4 gap-2`}>
      <Field label={meal._id ? "Meal" : "New meal"}><input className={inp} required value={v.name} onChange={(e) => set("name", e.target.value)} /></Field>
      <Field label="Time"><input className={inp} type="time" required value={v.time} onChange={(e) => set("time", e.target.value)} /></Field>
      {[["group", "School days"], ["weekendGroup", "Weekends"]].map(([key, title]) => (
        <Field key={key} label={title}>
          <select className={inp} value={shown(v[key])} onChange={(e) => set(key, e.target.value)}>
            {choices.map((g) => <option key={g} value={g}>{label(g)}</option>)}
          </select>
        </Field>
      ))}
      <button className={primary}>{meal._id ? "Save" : "Add meal"}</button>
      {meal._id && (
        <button type="button" className={btn}
          onClick={() => window.confirm(`Remove ${meal.name}?`) && send(() => API.patch(`/kitchen/meals/${meal._id}`, { isActive: false }))}>
          Remove
        </button>
      )}
    </form>
  );
}

export default function MealSettings() {
  const [head, load] = useData("/kitchen/headcount");
  if (!head) return <p className="text-sm text-slate-400">Loading…</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-500">Set who normally eats each meal. The cook can still change it on the day.</p>
      {head.meals.map((m) => <MealRow key={m._id} meal={m} mode={head.mode} onSaved={load} />)}
      <MealRow key={`new-${head.meals.length}`} meal={{}} mode={head.mode} onSaved={load} />
    </div>
  );
}
