// components/Kitchen/Today.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { oops } from "../library/kit";
import Issue from "./Issue";
import Receive from "./Receive";
import { useData, stockText, num, newLine } from "./parts";
import { mealFood } from "./mealPlan";

const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// the next meal still to be issued, allowing two hours for running late
const currentMeal = (meals) => {
  const d = new Date();
  const now = d.getHours() * 60 + d.getMinutes();
  return meals.find((m) => !m.issued && mins(m.time) >= now - 120)
    || meals.find((m) => !m.issued) || meals[meals.length - 1];
};

const Section = ({ title, children }) => (
  <section className="space-y-2">
    <h2 className="text-base font-extrabold text-brand-dark">{title}</h2>
    {children}
  </section>
);
const Row = ({ left, right }) => (
  <div className="flex justify-between gap-3 rounded-xl bg-white border border-slate-200 p-3 text-sm">
    <span>{left}</span><b className="text-right">{right}</b>
  </div>
);
const big = "min-h-[48px] rounded-xl px-4 font-bold disabled:opacity-60";

function Counter({ label, value, step, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <button aria-label={`${step} fewer ${label}`} className={`${big} bg-white text-brand-dark`}
        onClick={() => onChange(Math.max(0, (Number(value) || 0) - step))}>−{step}</button>
      <label className="text-center text-sm font-bold">
        <input type="number" min="0" inputMode="numeric" value={value}
          onChange={(e) => onChange(e.target.value === "" ? "" : Math.max(0, Math.floor(Number(e.target.value))))}
          className="w-32 bg-transparent text-center text-4xl font-extrabold border-b-2 border-white/60 focus:outline-none focus:border-white" />
        <span className="block">{label}</span>
      </label>
      <button aria-label={`${step} more ${label}`} className={`${big} bg-white text-brand-dark`}
        onClick={() => onChange((Number(value) || 0) + step)}>+{step}</button>
    </div>
  );
}

export default function Today() {
  const [data, load] = useData("/kitchen/overview");
  const [picked, setPicked] = useState(null);
  const [counts, setCounts] = useState({}); // changed student count per meal
  const [staffCounts, setStaffCounts] = useState({}); // changed staff count per meal
  const [qty, setQty] = useState({});
  const [busy, setBusy] = useState("");
  const [panel, setPanel] = useState(null); // { type: "issue" | "receive", start }

  // a tablet left open should not show yesterday
  useEffect(() => {
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  if (!data) return <p className="text-sm text-slate-500">Loading…</p>;

  const back = () => { setPanel(null); setCounts({}); setStaffCounts({}); load(); };
  if (panel) return (
    <div className="space-y-4">
      <button onClick={back} className={`${big} bg-white border border-slate-300 text-sm`}>
        <i className="fa-solid fa-arrow-left mr-2" />Back to Today
      </button>
      {panel.type === "issue" ? <Issue start={panel.start} onDone={back} /> : <Receive />}
    </div>
  );

  const meals = data.meals.filter((m) => m.group !== "none" || m.staffEaters > 0 || m.issued);
  const meal = meals.find((m) => m.mealId === picked) || (meals.length ? currentMeal(meals) : null);
  const hasStudents = meal && meal.group !== "none";
  const planned = hasStudents ? meal.eaters : 0;
  const typed = meal ? counts[meal.mealId] ?? planned : 0;
  const typedStaff = meal ? staffCounts[meal.mealId] ?? meal.staffEaters : 0;
  const students = Number(typed) || 0;
  const staff = Number(typedStaff) || 0;
  const eaters = students + staff;
  const extras = Math.max(0, students - planned);
  const away = Math.max(0, planned - students);
  const { lines, ready } = mealFood(meal, students, staff);
  const short = lines.filter((l) => l.qty > l.item.stock);
  const title = !meal ? ""
    : meal.staffMode !== "own" ? meal.dish?.name || "No dish planned"
    : [hasStudents && `Students: ${meal.dish?.name || "no dish"}`,
      `Staff: ${meal.staffDish?.name || "no dish"}`].filter(Boolean).join(" · ");

  const run = async (id, request) => {
    setBusy(id);
    try { await request(); }
    catch (err) { oops(err); }
    finally { await load(); setBusy(""); }
  };

  const issue = () => {
    if (eaters <= 0) return toast.error("No one is down to eat this meal");
    if (short.length) return toast.error(`Not enough ${short.map((l) => l.item.name).join(", ")} in store`);
    setPicked(meal.mealId); // stay here so Undo is in reach
    run("issue", async () => {
      await API.post("/kitchen/issue", {
        date: data.date, mealId: meal.mealId, group: meal.group, classes: [], extras, away, staff,
        lines: lines.map((l) => ({ item: l.item._id, qty: l.qty })), once: true,
      });
      toast.success(`${meal.name} issued`);
    });
  };

  const undo = () => run("undo", async () => {
    await API.post(`/kitchen/batches/${meal.issued.batch}/reverse`);
    toast.info("Undone. The food is back in the store");
  });

  const details = () => setPanel({
    type: "issue",
    start: {
      mealId: meal.mealId, group: meal.group, extras, away, staff, once: !meal.issued,
      lines: !meal.issued && lines.length ? lines.map((l) => newLine(l.item._id, l.qty)) : null,
    },
  });

  const skip = (id) => run(id, async () => {
    await API.post(`/kitchen/supplies/${id}/skip`);
    toast.info(
      <button onClick={() => API.post(`/kitchen/supplies/${id}/skip`, { undo: true }).then(load).catch(oops)}>
        Marked not received. <b>Undo</b>
      </button>
    );
  });

  return (
    <div className="space-y-5 max-w-3xl">
      <p className="text-sm font-bold text-slate-600">
        {new Date(`${data.date}T12:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
        {" · "}{data.students} students · {data.staff} staff
      </p>

      {!meal ? (
        <Row left="No meals today. Add them under Plan, then Meals." />
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto">
            {meals.map((m) => (
              <button key={m.mealId} onClick={() => setPicked(m.mealId)} aria-pressed={m.mealId === meal.mealId}
                className={`flex-1 shrink-0 min-h-[52px] rounded-xl px-3 text-sm font-bold ${
                  m.mealId === meal.mealId ? "bg-brand-orange text-white"
                    : m.issued ? "bg-brand-dark text-white" : "bg-white border border-slate-300"}`}>
                {m.issued && <i className="fa-solid fa-check mr-1" />}{m.name}
                <span className="block text-xs font-medium">{m.time}</span>
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-[#D9430F] p-4 text-white space-y-3">
            <p className="text-2xl font-extrabold">{title}</p>

            {meal.issued ? (
              <>
                <p className="rounded-xl bg-brand-dark p-4 text-lg font-bold">
                  <i className="fa-solid fa-circle-check mr-2" />Issued for {meal.issued.eaters}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button className={`${big} bg-white text-brand-dark`} disabled={!!busy} onClick={undo}>Undo</button>
                  <button className={`${big} border-2 border-white`} onClick={details}>Issue more</button>
                </div>
              </>
            ) : (
              <>
                {hasStudents && (
                  <Counter label="students" step={10} value={typed}
                    onChange={(v) => setCounts({ ...counts, [meal.mealId]: v })} />
                )}
                {meal.staffEaters > 0 && (
                  <Counter label="staff" step={1} value={typedStaff}
                    onChange={(v) => setStaffCounts({ ...staffCounts, [meal.mealId]: v })} />
                )}
                <p className="text-center text-lg font-extrabold">{eaters} eating</p>

                {lines.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {lines.map((l) => {
                      const over = l.qty > l.item.stock;
                      return (
                        <div key={l.item._id} className={`rounded-xl p-3 ${over ? "bg-white text-red-700" : "bg-[#C2370F]"}`}>
                          <p className="text-sm font-bold">{l.item.name}</p>
                          <p className="text-xl font-extrabold">{l.qty} {l.item.unit}</p>
                          {over && <p className="text-xs font-bold">Only {num(l.item.stock)} in store</p>}
                        </div>
                      );
                    })}
                  </div>
                )}

                {ready ? (
                  <button className={`${big} w-full bg-white text-brand-dark text-lg`} disabled={!!busy} onClick={issue}>
                    {busy === "issue" ? "Saving…" : `Issue ${meal.name.toLowerCase()}`}
                  </button>
                ) : (
                  <button className={`${big} w-full bg-white text-brand-dark text-lg`} onClick={details}>
                    Choose food to issue
                  </button>
                )}
                <button className="w-full min-h-[44px] text-sm font-bold underline" onClick={details}>
                  Change details
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {data.due.length > 0 && (
        <Section title="Expected today">
          {data.due.map((s) => (
            <div key={s._id} className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2">
              <p className="text-sm"><i className="fa-solid fa-truck mr-2 text-brand-orange" />
                <b>{s.item?.name}</b> from {s.source} at {s.time}</p>
              <div className="flex items-center gap-2">
                <input type="number" min="0" step="any" inputMode="decimal" aria-label="Amount received"
                  className="w-20 min-h-[48px] rounded-xl border border-slate-300 text-center text-lg font-bold"
                  value={qty[s._id] ?? s.qty} onChange={(e) => setQty({ ...qty, [s._id]: e.target.value })} />
                <span className="text-sm">{s.item?.unit}</span>
                <button className={`${big} flex-1 bg-brand-dark text-white`} disabled={busy === s._id}
                  onClick={() => run(s._id, () => API.post(`/kitchen/supplies/${s._id}/receive`, { qty: qty[s._id] ?? s.qty }))}>
                  Received
                </button>
              </div>
              <button className="min-h-[40px] text-sm font-bold text-slate-600 underline" disabled={busy === s._id}
                onClick={() => skip(s._id)}>Not received</button>
            </div>
          ))}
        </Section>
      )}

      <button className={`${big} w-full bg-brand-dark text-white`} onClick={() => setPanel({ type: "receive" })}>
        <i className="fa-solid fa-truck-ramp-box mr-2" />Receive delivery
      </button>

      {data.low.length > 0 && (
        <Section title="Low stock">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {data.low.map((i) => (
              <div key={i._id} className="rounded-2xl border-2 border-red-500 bg-white p-3">
                <p className="text-sm font-bold text-red-700">{i.name}</p>
                <p className="text-xl font-extrabold">{stockText(i)}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {data.shortages.length > 0 && (
        <Section title="Buy for the next 7 days">
          {data.shortages.map((s) => (
            <Row key={s.item._id} left={s.item.name} right={`${num(s.short)} ${s.item.unit}`} />
          ))}
        </Section>
      )}

      {data.expiring.length > 0 && (
        <Section title="Check expiry dates">
          {data.expiring.map((m) => <Row key={m._id} left={m.item.name} right={m.expiry} />)}
        </Section>
      )}

      {data.canFeed.length > 0 && (
        <Section title="What the store can feed">
          {data.canFeed.map((d) => (
            <Row key={d.dish}
              left={<>{d.dish}<span className="block text-slate-500">{d.runsOutFirst} runs out first</span></>}
              right={<>{d.servings} servings<span className="block font-normal text-slate-500">{d.schoolMeals} whole-school meals</span></>} />
          ))}
        </Section>
      )}
    </div>
  );
}
