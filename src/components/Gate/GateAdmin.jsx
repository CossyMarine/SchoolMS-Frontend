import { useEffect, useState } from "react";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { useGate } from "./GateProvider";
import { day, downloadCsv, hm } from "./gateUtils";
import { Chips, Empty, Field, Title, alt, btn, card, inp } from "./GateUI";

const CATS = {
  Gate: "bg-emerald-500", Visitor: "bg-sky-500", Student: "bg-violet-500",
  Settings: "bg-amber-500", Security: "bg-rose-500", Undo: "bg-orange-600",
};

export function Audit() {
  const { version, notify } = useGate();
  const [date, setDate] = useState(day());
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [entries, setEntries] = useState([]);

  useEffect(() => {
    let live = true;
    API.get("/gate/audit", { params: { date } })
      .then((r) => live && setEntries(r.data.entries))
      .catch(() => live && notify("Could not load the audit log."));
    return () => { live = false; };
  }, [date, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = entries.filter(
    (e) => (cat === "All" || e.cat === cat) && JSON.stringify(e).toLowerCase().includes(q.toLowerCase())
  );
  const stats = [
    ["Actions", entries.length],
    ["Undos", entries.filter((e) => e.cat === "Undo").length],
    ["Exports", entries.filter((e) => e.action === "Records exported").length],
  ];

  const exportCsv = () =>
    downloadCsv(`gate-audit-${date}.csv`, [
      ["Date", "Time", "User", "Role", "Day type", "Category", "Action", "Person", "Why", "Changes"],
      ...rows.map((e) => [day(e.t), hm(e.t), e.by, e.role, e.mode, e.cat, e.action, e.who, e.why,
        (e.changes || []).map(([k, a, b]) => `${k}: ${a ?? ""} -> ${b ?? ""}`).join("; ")]),
    ]);

  return (
    <div className="space-y-3">
      <Title>Audit log</Title>
      <div className="grid grid-cols-3 gap-2">
        {stats.map(([k, n]) => (
          <div key={k} className={`${card} !p-3 text-center`}><b className="block text-2xl">{n}</b><small>{k}</small></div>
        ))}
      </div>
      <Field label="Date" type="date" value={date} onChange={(v) => v && setDate(v)} />
      <input className={inp} placeholder="Search name, watchman or action" value={q} onChange={(e) => setQ(e.target.value)} />
      <Chips list={["All", ...Object.keys(CATS)]} value={cat} onChange={setCat} />
      <button className={alt} onClick={exportCsv}>Export audit (CSV)</button>
      {rows.length ? rows.map((e) => (
        <details key={e.id} className={`${card} !p-3`}>
          <summary className="flex gap-3 items-center cursor-pointer list-none">
            <span className={`w-3 h-3 rounded-full shrink-0 ${CATS[e.cat]}`} />
            <span className="flex-1 text-sm">
              <b>{e.action}</b>
              <span className="block">{e.who}</span>
              <small className="text-slate-500">{hm(e.t)} · {e.by} ({e.role})</small>
            </span>
            <span className="text-slate-400">▾</span>
          </summary>
          <div className="mt-3 border-t pt-2 text-sm space-y-1">
            <p className="text-slate-500">{new Date(e.t).toLocaleString()} · {e.mode} · {e.cat}</p>
            {e.why && <p className="rounded-xl bg-orange-50 p-2"><b>Why:</b> {e.why}</p>}
            {(e.changes || []).map(([k, a, b]) => (
              <p key={k} className="flex justify-between gap-3">
                <span className="text-slate-500">{k}</span>
                <span className="text-right">
                  {a !== null && <s className="text-rose-600 mr-1">{a}</s>}
                  {b !== null && <b>{b}</b>}
                </span>
              </p>
            ))}
          </div>
        </details>
      )) : <Empty>No activity for this choice.</Empty>}
    </div>
  );
}

export function More() {
  const { data, act } = useGate();
  const { logout } = useAuth();
  const [note, setNote] = useState("");
  const [late, setLate] = useState(data.late);

  const saveNote = async () => {
    if (note.trim() && (await act(() => API.post("/gate/notes", { text: note }), "Note saved"))) setNote("");
  };

  return (
    <div className="space-y-3">
      <Title>More</Title>
      <div className={`${card} space-y-2`}>
        <h3 className="font-bold">Shift handover</h3>
        <Field label="Note for the next watchman" value={note} onChange={setNote} />
        <button className={alt} onClick={saveNote}>Save note</button>
        {data.notes.map((n) => (
          <p key={n.t} className="text-sm border-t pt-2">
            {n.text}<small className="block text-slate-500">{day(n.t)} {hm(n.t)}, {n.by}</small>
          </p>
        ))}
      </div>
      <div className={`${card} space-y-2`}>
        <h3 className="font-bold">Watchman on duty</h3>
        <p className="text-sm">{data.guard}</p>
        <button className={alt} onClick={logout}>Change watchman (log out)</button>
      </div>
      {data.isAdmin && (
        <div className={`${card} space-y-2`}>
          <h3 className="font-bold">Admin</h3>
          <Field label="Late after" type="time" value={late} onChange={setLate} />
          <button className={btn} onClick={() => act(() => API.patch("/gate/settings", { late }), "Saved")}>Save</button>
        </div>
      )}
    </div>
  );
}
