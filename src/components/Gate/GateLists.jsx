import { useEffect, useState } from "react";
import API from "../../api/axios";
import { useGate } from "./GateProvider";
import { Profile, UndoForm, VisitorForm } from "./GateForms";
import { day, detail, downloadCsv, hm, isIn, isOut, isOverdue } from "./gateUtils";
import { Avatar, Chips, Empty, Field, LogRow, Title, VisitorCard, alt, btn, card, inp } from "./GateUI";

export function Visitors() {
  const { data, act, openSheet } = useGate();
  const inside = data.visitors.filter((v) => !v.out);
  const left = data.visitors.filter((v) => v.out);
  const signOut = (v) =>
    act(() => API.post(`/gate/visitors/${v.id}/out`), `${v.n} out. Collect tag ${v.tag}.`,
      () => act(() => API.post(`/gate/visitors/${v.id}/undo`, { reason: "Tapped by mistake" }), "Record undone"));

  return (
    <div className="space-y-3">
      <Title>Visitors</Title>
      <button className={btn} onClick={() => openSheet(<VisitorForm />)}>+ Sign in visitor</button>
      <h3 className="font-bold">Inside ({inside.length})</h3>
      <div className="grid gap-2 md:grid-cols-2">
        {inside.length ? inside.map((v) => <VisitorCard key={v.id} v={v} onOut={signOut} />) : <Empty>None inside.</Empty>}
      </div>
      <h3 className="font-bold">Left today</h3>
      <div className="grid gap-2 md:grid-cols-2">
        {left.length ? left.map((v) => <VisitorCard key={v.id} v={v} />) : <Empty>None yet.</Empty>}
      </div>
    </div>
  );
}

export function Students({ go }) {
  const { data, filter, setFilter, setTyped, openSheet } = useGate();
  const [q, setQ] = useState("");

  const tests = {
    All: () => true,
    In: (s) => isIn(s, data.mode),
    Out: isOut,
    "Not arrived": (s) => !s.arrived,
    Overdue: isOverdue,
  };
  const found = data.students.filter(
    (s) => `${s.n} ${s.adm} ${s.c}`.toLowerCase().includes(q.toLowerCase()) && tests[filter](s)
  );
  const use = (s) => { setTyped(s.adm.replace(/\D/g, "") === s.adm ? s.adm : s.adm.match(/(\d+)\D*$/)?.[1] || ""); go("gate"); };

  return (
    <div className="space-y-3">
      <Title>Students</Title>
      <input className={inp} placeholder="Search name, number or class" value={q} onChange={(e) => setQ(e.target.value)} />
      <Chips list={Object.keys(tests)} value={filter} onChange={setFilter} />
      <div className="grid gap-2 md:grid-cols-2">
        {found.length ? found.slice(0, 200).map((s) => (
          <button key={s.id} className={`${card} !p-3 flex gap-3 items-center text-left`}
            onClick={() => openSheet(<Profile student={s} onUse={use} />)}>
            <Avatar name={s.n} />
            <span className="flex-1">
              <b>{s.n}</b><small className="block text-slate-500">{s.adm} · {s.c}</small>
            </span>
            <small className={`font-bold ${isOverdue(s) ? "text-red-600" : isIn(s, data.mode) ? "text-emerald-600" : "text-slate-400"}`}>
              {isOverdue(s) ? "Overdue" : isIn(s, data.mode) ? "In" : "Out"}
            </small>
          </button>
        )) : <Empty>No students here.</Empty>}
      </div>
      {found.length > 200 && <Empty>Showing 200. Search to find others.</Empty>}
    </div>
  );
}

export function Records() {
  const { data, version, notify, openSheet } = useGate();
  const [date, setDate] = useState(day());
  const [filter, setFilter] = useState("All");
  const [rec, setRec] = useState({ logs: [], visitors: [] });

  useEffect(() => {
    let live = true;
    API.get("/gate/records", { params: { date } })
      .then((r) => live && setRec(r.data))
      .catch(() => live && notify("Could not load records."));
    return () => { live = false; };
  }, [date, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const logs = rec.logs.filter(
    (l) => filter === "All" || filter.toLowerCase() === l.dir || (filter === "Flagged" && l.flag)
  );
  const visitors = ["All", "Visitors"].includes(filter) ? rec.visitors : [];

  const exportCsv = () => {
    downloadCsv(`gate-${date}.csv`, [
      ["Type", "Time", "Admission", "Name", "Direction", "Details", "Watchman"],
      ...rec.logs.map((l) => ["Student", hm(l.t), l.adm, l.n, l.dir, detail(l), l.by]),
      ...rec.visitors.map((v) => ["Visitor", hm(v.in), v.adm, v.n, v.out ? `out ${hm(v.out)}` : "inside",
        [v.phone, v.nid, v.host, v.car, `tag ${v.tag}`].filter(Boolean).join(", "), v.by]),
    ]);
    API.post("/gate/export-log", { date }).catch(() => {});
  };

  const undo = (type, id) => (
    <button className={`${alt} w-full`} onClick={() => openSheet(<UndoForm type={type} id={id} />)}>↶ Undo</button>
  );

  return (
    <div className="space-y-3">
      <Title>Records</Title>
      <Field label="Date" type="date" value={date} onChange={(v) => v && setDate(v)} />
      <Chips list={["All", "In", "Out", "Visitors", ...(data.isAdmin ? ["Flagged"] : [])]} value={filter} onChange={setFilter} />
      <button className={alt} onClick={exportCsv}>Export this day (CSV)</button>
      {logs.map((l) => (
        <div key={l.id} className="space-y-1">
          <LogRow l={l} />
          {l.canUndo && undo("log", l.id)}
        </div>
      ))}
      {visitors.map((v) => (
        <div key={v.id} className="space-y-1">
          <VisitorCard v={v} />
          {v.canUndo && undo("vis", v.id)}
        </div>
      ))}
      {!logs.length && !visitors.length && <Empty>No records.</Empty>}
    </div>
  );
}
