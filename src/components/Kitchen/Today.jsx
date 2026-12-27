import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { inp, primary, btn, oops } from "../library/kit";
import { card } from "../sports/kit";
import { useData, stockText, num, GROUP_LABELS } from "./parts";

const Box = ({ title, empty, children }) => (
  <section className={`${card} space-y-2`}>
    <h2 className="font-bold text-sm">{title}</h2>
    {empty ? <p className="text-slate-400">Nothing to show.</p> : children}
  </section>
);
const Row = ({ left, right }) => (
  <div className="flex justify-between gap-3"><span>{left}</span><b className="text-right">{right}</b></div>
);

export default function Today() {
  const [data, load] = useData("/kitchen/overview");
  const [qty, setQty] = useState({});
  const [busy, setBusy] = useState("");
  if (!data) return <p className="text-sm text-slate-400">Loading…</p>;

  const run = async (id, request) => {
    setBusy(id);
    try { await request(); await load(); }
    catch (err) { oops(err); }
    finally { setBusy(""); }
  };

  const skip = (id) => run(id, async () => {
    await API.post(`/kitchen/supplies/${id}/skip`);
    toast.info(
      <button onClick={() => API.post(`/kitchen/supplies/${id}/skip`, { undo: true }).then(load).catch(oops)}>
        Marked not received. <b>Undo</b>
      </button>
    );
  });

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <Box title={`Today's meals · ${data.students} students`} empty={!data.meals.length}>
        {data.meals.filter((m) => m.group !== "none").map((m) => (
          <Row key={m.mealId}
            left={<>{m.time} {m.name}<span className="block text-slate-400">{m.dish?.name || "No dish planned"}</span></>}
            right={<>{m.eaters}<span className="block font-normal text-slate-400">{GROUP_LABELS[m.group]}</span></>} />
        ))}
      </Box>

      <Box title="Expected today" empty={!data.due.length}>
        {data.due.map((s) => (
          <div key={s._id} className="border-t border-slate-100 pt-2 space-y-1">
            <p><b>{s.item?.name}</b> from {s.source} at {s.time}</p>
            <div className="flex gap-2 items-center">
              <input className={`${inp} !w-24`} type="number" min="0" step="any"
                value={qty[s._id] ?? s.qty} onChange={(e) => setQty({ ...qty, [s._id]: e.target.value })} />
              <span>{s.item?.unit}</span>
              <button className={primary} disabled={busy === s._id}
                onClick={() => run(s._id, () => API.post(`/kitchen/supplies/${s._id}/receive`, { qty: qty[s._id] ?? s.qty }))}>
                Received
              </button>
              <button className={btn} disabled={busy === s._id} onClick={() => skip(s._id)}>Not received</button>
            </div>
          </div>
        ))}
      </Box>

      <Box title="What the store can feed" empty={!data.canFeed.length}>
        {data.canFeed.map((d) => (
          <Row key={d.dish}
            left={<>{d.dish}<span className="block text-slate-400">{d.runsOutFirst} runs out first</span></>}
            right={<>{d.servings} servings<span className="block font-normal text-slate-400">{d.schoolMeals} whole-school meals</span></>} />
        ))}
      </Box>

      <Box title="Low stock" empty={!data.low.length}>
        {data.low.map((i) => <Row key={i._id} left={i.name} right={<span className="text-red-600">{stockText(i)}</span>} />)}
      </Box>

      <Box title="Short for the next 7 days" empty={!data.shortages.length}>
        {data.shortages.map((s) => <Row key={s.item._id} left={s.item.name} right={`short ${num(s.short)} ${s.item.unit}`} />)}
      </Box>

      <Box title="Expiry dates to check" empty={!data.expiring.length}>
        {data.expiring.map((m) => <Row key={m._id} left={m.item.name} right={m.expiry} />)}
      </Box>
    </div>
  );
}
