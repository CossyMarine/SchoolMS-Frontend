// src/components/admin/DormsModal.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const inp = "px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-orange-500";
const btn = "px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 hover:bg-slate-50";
const primary = "px-4 py-2 rounded-lg text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-50";
const EMPTY = { name: "", genderRestriction: "", capacity: "", classes: [] };

export default function DormsModal({ classes, genderMode, onClose }) {
  const [data, setData] = useState({ dorms: [], unallocated: 0 });
  const [form, setForm] = useState(null); // add or edit
  const [open, setOpen] = useState(null); // dorm whose residents are shown
  const [residents, setResidents] = useState([]);
  const [picked, setPicked] = useState([]);
  const [target, setTarget] = useState("");
  const [beds, setBeds] = useState({});
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const mixed = !genderMode || genderMode === "askEachTime";

  const load = () => API.get("/dorms").then((res) => setData(res.data));
  useEffect(() => {
    load().catch(() => toast.error("Failed to load dorms"));
  }, []);

  const run = async (fn, done) => {
    setBusy(true);
    try {
      await fn();
      if (done) toast.success(done);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const show = (dorm) => {
    setPicked([]);
    setTarget("");
    if (open === dorm._id) return setOpen(null);
    setOpen(dorm._id);
    setResidents([]);
    run(async () => setResidents((await API.get(`/dorms/${dorm._id}/students`)).data.students));
  };

  const submit = (e) => {
    e.preventDefault();
    const { _id, ...body } = form;
    if (!mixed) delete body.genderRestriction;
    body.capacity = Number(body.capacity);
    run(async () => {
      if (_id) await API.patch(`/dorms/${_id}`, body);
      else await API.post("/dorms", body);
      setForm(null);
    }, _id ? "Dorm updated" : "Dorm added");
  };

  const move = () =>
    run(async () => {
      await API.post("/dorms/move", { studentIds: picked, dormId: target });
      setOpen(null);
    }, "Learners moved");

  const balance = (apply) =>
    run(async () => {
      const res = await API.post("/dorms/rebalance", { apply });
      setPlan(apply ? null : res.data);
      if (apply) setOpen(null);
    }, apply ? "Dorms rebalanced" : null);

  const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const total = data.dorms.reduce((a, d) => a + d.capacity, 0);
  const used = data.dorms.reduce((a, d) => a + d.occupantCount, 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
      <div className="bg-white rounded-xl max-w-2xl w-full shadow-2xl max-h-[92vh] flex flex-col">
        <div className="p-5 border-b border-slate-200 flex justify-between items-start">
          <div>
            <h3 className="text-lg font-bold">Dormitories</h3>
            <p className="text-xs text-slate-500">
              {used} of {total} beds used
              {data.unallocated > 0 && <span className="text-red-600 font-semibold"> · {data.unallocated} boarder(s) without a bed</span>}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-black">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex gap-2">
            <button className={primary} onClick={() => setForm(EMPTY)}>Add dorm</button>
            <button className={btn} disabled={busy} onClick={() => balance(false)}>Rebalance</button>
          </div>

          {form && (
            <form onSubmit={submit} className="border border-slate-200 rounded-lg p-3 space-y-3">
              <div className="flex flex-wrap gap-2">
                <input required placeholder="Dorm name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`${inp} flex-1 min-w-[140px]`} />
                <input required type="number" min="1" placeholder="Beds" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} className={`${inp} w-24`} />
                {mixed && (
                  <select required value={form.genderRestriction} onChange={(e) => setForm({ ...form, genderRestriction: e.target.value })} className={inp}>
                    <option value="">Gender…</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                )}
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-700 uppercase mb-1.5">Who sleeps here</p>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setForm({ ...form, classes: [] })} className={form.classes.length ? btn : primary}>All school</button>
                  {classes.map((c) => (
                    <button type="button" key={c._id} onClick={() => setForm({ ...form, classes: toggle(form.classes, c._id) })} className={form.classes.includes(c._id) ? primary : btn}>
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className={btn} onClick={() => setForm(null)}>Cancel</button>
                <button className={primary} disabled={busy}>Save</button>
              </div>
            </form>
          )}

          {plan && (
            <div className="border border-orange-300 bg-orange-50 rounded-lg p-3 text-xs space-y-2">
              <p className="font-bold">{plan.moves.length} move(s) suggested</p>
              <ul className="max-h-36 overflow-y-auto space-y-0.5">
                {plan.moves.map((m) => (
                  <li key={m.studentId}>{m.name}: {m.from || "no dorm"} → {m.to}</li>
                ))}
              </ul>
              {plan.unplaced.length > 0 && <p className="text-red-600">No suitable bed for {plan.unplaced.length} learner(s).</p>}
              <div className="flex justify-end gap-2">
                <button className={btn} onClick={() => setPlan(null)}>Close</button>
                <button className={primary} disabled={busy || !plan.moves.length} onClick={() => balance(true)}>Apply moves</button>
              </div>
            </div>
          )}

          {!data.dorms.length && <p className="text-xs text-slate-400 text-center py-6">No dorms yet. Add your first one.</p>}

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg empty:hidden">
            {data.dorms.map((d) => (
              <div key={d._id} className="p-3">
                <div className="flex justify-between gap-3">
                  <button className="text-left flex-1" onClick={() => show(d)}>
                    <span className="text-sm font-bold">{d.name}</span>
                    {!d.isActive && <span className="ml-2 text-[10px] text-slate-400 uppercase">inactive</span>}
                    <span className="block text-[11px] text-slate-500 capitalize">
                      {d.genderRestriction} · {d.classes?.length ? classes.filter((c) => d.classes.includes(c._id)).map((c) => c.name).join(", ") : "All school"}
                    </span>
                  </button>
                  <p className="text-xs font-semibold text-right">
                    {d.occupantCount}/{d.capacity || "∞"}
                    <span className="block text-[10px] font-normal text-slate-500">{d.freeBeds ?? "∞"} free</span>
                  </p>
                </div>
                <div className="h-1.5 bg-slate-100 rounded mt-2">
                  <div className={`h-1.5 rounded ${d.freeBeds === 0 ? "bg-red-500" : "bg-orange-500"}`} style={{ width: `${d.capacity ? Math.min(100, (d.occupantCount / d.capacity) * 100) : 0}%` }} />
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <input type="number" min="1" placeholder="+ beds" value={beds[d._id] || ""} onChange={(e) => setBeds({ ...beds, [d._id]: e.target.value })} className={`${inp} w-20`} />
                  <button className={btn} disabled={busy || !beds[d._id]} onClick={() => run(async () => {
                    await API.post(`/dorms/${d._id}/beds`, { beds: Number(beds[d._id]) });
                    setBeds({ ...beds, [d._id]: "" });
                  }, "Beds added")}>Add</button>
                  <button className={btn} onClick={() => setForm({ _id: d._id, name: d.name, genderRestriction: d.genderRestriction === "any" ? "" : d.genderRestriction, capacity: d.capacity || "", classes: d.classes || [] })}>Edit</button>
                  <button className={btn} onClick={() => run(() => API.patch(`/dorms/${d._id}`, { isActive: !d.isActive }))}>{d.isActive ? "Deactivate" : "Activate"}</button>
                  <button className={`${btn} text-red-600`} onClick={() => window.confirm(`Delete "${d.name}"?`) && run(() => API.delete(`/dorms/${d._id}`), "Dorm deleted")}>Delete</button>
                </div>

                {open === d._id && (
                  <div className="mt-3 bg-slate-50 rounded-lg p-3">
                    {!residents.length && <p className="text-xs text-slate-400">No learners to show.</p>}
                    <div className="max-h-48 overflow-y-auto space-y-1">
                      {residents.map((s) => (
                        <label key={s._id} className="flex items-center gap-2 text-xs">
                          <input type="checkbox" checked={picked.includes(s._id)} onChange={() => setPicked(toggle(picked, s._id))} />
                          <span className="flex-1">{s.firstName} {s.lastName}</span>
                          <span className="text-slate-500">{s.class?.name} {s.stream}</span>
                        </label>
                      ))}
                    </div>
                    {picked.length > 0 && (
                      <div className="flex gap-2 mt-3">
                        <select value={target} onChange={(e) => setTarget(e.target.value)} className={`${inp} flex-1`}>
                          <option value="">Move {picked.length} to…</option>
                          {data.dorms.filter((x) => x._id !== d._id && x.isActive).map((x) => (
                            <option key={x._id} value={x._id}>{x.name} ({x.freeBeds ?? "∞"} free)</option>
                          ))}
                        </select>
                        <button className={primary} disabled={!target || busy} onClick={move}>Move</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
