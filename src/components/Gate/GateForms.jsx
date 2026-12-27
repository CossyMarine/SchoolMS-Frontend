import { useEffect, useState } from "react";
import API from "../../api/axios";
import { useGate } from "./GateProvider";
import { day, hm, matchStudents } from "./gateUtils";
import { Chips, Empty, Field, LogRow, Title, alt, btn, inp } from "./GateUI";

export function OutForm({ student }) {
  const { data, record, notify } = useGate();
  const [f, setF] = useState({ reason: "", details: "", approver: "", back: "", collector: "", carried: "" });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const closing = data.mode === "Closing day";

  const submit = () => {
    if (closing) {
      if (!f.collector.trim()) return notify("Enter who collected the student.");
      return record(student.id, "out", { collector: f.collector, carried: f.carried });
    }
    if (!f.reason || !f.approver.trim()) return notify("Choose a reason and enter who approved.");
    record(student.id, "out", {
      reason: [f.reason, f.details.trim()].filter(Boolean).join(": "),
      approver: f.approver, back: f.back, carried: f.carried,
    });
  };

  return (
    <>
      <Title>{student.n} going out</Title>
      {closing ? (
        <>
          {student.pick && <p className="rounded-xl bg-amber-50 p-3 text-sm">Allowed to collect: {student.pick}</p>}
          <Field label="Collected by (name and phone, or Self)" value={f.collector} onChange={set("collector")} />
        </>
      ) : (
        <>
          <p className="text-sm font-semibold">Reason</p>
          <Chips wrap value={f.reason} onChange={set("reason")}
            list={["Medical", "Fees", "Family", "Sports", "Discipline", "Home", "Other"]} />
          <Field label="Details" value={f.details} onChange={set("details")} />
          <Field label="Approved by" value={f.approver} onChange={set("approver")} />
          <Field label="Expected back (optional)" type="time" value={f.back} onChange={set("back")} />
        </>
      )}
      <Field label="Items carried out (optional)" value={f.carried} onChange={set("carried")} />
      <button className={`${btn} w-full`} onClick={submit}>Record OUT</button>
    </>
  );
}

export function FlagForm({ logId }) {
  const { act, close, notify } = useGate();
  const [f, setF] = useState({ type: "", found: "", action: "", witness: "" });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const submit = async () => {
    if (!f.type || !f.found.trim()) return notify("Choose a type and describe it.");
    if (await act(() => API.patch(`/gate/logs/${logId}/flag`, f), "Note saved")) close();
  };

  return (
    <>
      <Title>Entry note</Title>
      <Chips wrap value={f.type} onChange={set("type")} list={["Prohibited item", "Injury", "Uniform", "Other"]} />
      <Field label="What was found or seen" value={f.found} onChange={set("found")} />
      <Field label="Action taken" value={f.action} onChange={set("action")} />
      <Field label="Witness" value={f.witness} onChange={set("witness")} />
      <button className={`${btn} w-full`} onClick={submit}>Save note</button>
    </>
  );
}

export function VisitorForm() {
  const { data, act, close, notify } = useGate();
  const [f, setF] = useState(() => {
    let tag = 1;
    while (data.visitors.some((v) => !v.out && v.tag === String(tag))) tag++;
    return { phone: "", name: "", idNumber: "", adm: "", host: "", vehicle: "", tag: String(tag) };
  });
  const [chosen, setChosen] = useState("");
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const matches = matchStudents(data.students, f.adm.trim());
  const student = matches.length === 1 ? matches[0] : matches.find((s) => s.id === chosen);

  // fill in details for a returning visitor
  useEffect(() => {
    const phone = f.phone.trim();
    if (phone.length < 10) return;
    let live = true;
    API.get("/gate/visitors/lookup", { params: { phone } })
      .then(({ data: { visitor: v } }) => {
        if (live && v) {
          setF((x) => ({
            ...x, name: v.n, idNumber: v.nid || "", adm: v.adm || "", host: v.host || "", vehicle: v.car || "",
          }));
        }
      })
      .catch(() => {});
    return () => { live = false; };
  }, [f.phone]);

  const submit = async () => {
    if (!f.name.trim() || !f.phone.trim()) return notify("Enter the name and phone.");
    if (f.adm.trim() && !student) return notify(matches.length ? "Choose the student." : "No student with that number.");
    if (!f.adm.trim() && !f.host.trim()) return notify("Enter who they are visiting.");
    const ok = await act(() => API.post("/gate/visitors", { ...f, studentId: student?.id }), "Visitor signed in");
    if (ok) close();
  };

  return (
    <>
      <Title>Visitor</Title>
      <Field label="Phone (returning visitors fill in)" type="tel" value={f.phone} onChange={set("phone")} />
      <Field label="Full name" value={f.name} onChange={set("name")} />
      <Field label="ID number (optional)" value={f.idNumber} onChange={set("idNumber")} />
      <Field label="Visiting student (admission number)" inputMode="numeric" value={f.adm} onChange={set("adm")} />
      {matches.length > 1 && (
        <select className={inp} value={chosen} onChange={(e) => setChosen(e.target.value)}>
          <option value="">Choose the student</option>
          {matches.map((s) => <option key={s.id} value={s.id}>{s.n} ({s.adm})</option>)}
        </select>
      )}
      {student && <p className="text-sm text-emerald-700">{student.n} · {student.c}</p>}
      <Field label="Or visiting whom" value={f.host} onChange={set("host")} />
      <Field label="Vehicle (optional)" value={f.vehicle} onChange={set("vehicle")} />
      <Field label="Tag number" value={f.tag} onChange={set("tag")} />
      <button className={`${btn} w-full`} onClick={submit}>Sign in</button>
    </>
  );
}

export function UndoForm({ type, id }) {
  const { act, close, notify, setLastId } = useGate();
  const [reason, setReason] = useState("");
  const [more, setMore] = useState("");

  const submit = async () => {
    if (!reason) return notify("Choose why you are undoing it.");
    const body = { reason: [reason, more.trim()].filter(Boolean).join(": ") };
    const url = type === "log" ? `/gate/logs/${id}/undo` : `/gate/visitors/${id}/undo`;
    if (await act(() => API.post(url, body), "Record undone")) { setLastId(""); close(); }
  };

  return (
    <>
      <Title>Undo this record?</Title>
      <p className="text-sm text-slate-500">The record is reversed, and the audit log keeps a copy.</p>
      <Chips wrap value={reason} onChange={setReason} list={["Wrong person", "Tapped by mistake", "Wrong details", "Other"]} />
      <Field label="More details (optional)" value={more} onChange={setMore} />
      <button className={`${btn} w-full`} onClick={submit}>Undo record</button>
    </>
  );
}

export function Profile({ student, onUse }) {
  const { data, act, close } = useGate();
  const [pick, setPick] = useState(student.pick);
  const [history, setHistory] = useState(null);

  useEffect(() => {
    API.get(`/gate/students/${student.id}`)
      .then((r) => setHistory(r.data))
      .catch(() => setHistory({ logs: [], visitors: [] }));
  }, [student.id]);

  const update = (body) => API.patch(`/gate/students/${student.id}`, body);
  const save = async () => { if (await act(() => update({ pick }), "Saved")) close(); };
  const remove = async () => {
    if (!window.confirm(`Remove ${student.n} from the gate list?`)) return;
    const ok = await act(() => update({ hidden: true }), "Removed. History is kept.",
      () => act(() => update({ hidden: false }), "Restored"));
    if (ok) close();
  };

  return (
    <>
      <Title>{student.n}</Title>
      <p>{student.adm} · {student.c}</p>
      <button className={`${btn} w-full`} onClick={() => { close(); onUse(student); }}>Record in or out</button>
      {data.isAdmin && (
        <>
          <Field label="Who may collect" value={pick} onChange={setPick} />
          <button className={`${alt} w-full`} onClick={save}>Save details</button>
          <button className="w-full text-red-600 text-sm" onClick={remove}>Remove from gate list</button>
        </>
      )}
      <h3 className="font-bold">History</h3>
      {!history ? <Empty>Loading...</Empty>
        : history.logs.length ? history.logs.map((l) => <LogRow key={l.id} l={l} />)
        : <Empty>No records yet.</Empty>}
      {history?.visitors.length > 0 && (
        <>
          <h3 className="font-bold">Visitors</h3>
          {history.visitors.map((v) => (
            <p key={v.id} className="text-sm">{day(v.in)} {hm(v.in)} {v.n}, {v.phone}</p>
          ))}
        </>
      )}
    </>
  );
}
