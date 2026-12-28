import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { alt, btn, card, inp, Chips, Empty, Field } from "../Gate/GateUI";
import { useDesk, errorText } from "./DeskProvider";
import Sheet from "./Sheet";

// [key, label, input type]
const f = (key, label, type = "text") => [key, label, type];
const PHONE = f("phone", "Phone", "tel"), DATE = f("date", "Date", "date"), TIME = f("time", "Time", "time");
const KINDS = {
  enquiry: ["Enquiries", [f("name", "From"), PHONE, f("details", "Question", "area"), f("person", "Assigned to"), f("response", "Response", "area"), DATE]],
  visitor: ["Visitors", [f("name", "Name"), PHONE, f("person", "Person visited"), f("details", "Purpose", "area"), DATE, f("time", "Arrival", "time"), f("timeOut", "Departure", "time")]],
  appointment: ["Appointments", [f("name", "Visitor"), PHONE, f("person", "To see"), DATE, TIME, f("details", "Purpose", "area")]],
  meeting: ["Meetings", [f("name", "Title"), f("person", "Participants", "area"), DATE, TIME, f("details", "Agenda", "area"), f("response", "Meeting notes", "area")]],
  message: ["Messages", [f("name", "From"), PHONE, f("person", "For whom"), f("details", "Message", "area")]],
  letter: ["Correspondence", [f("direction", "Direction", ["Incoming", "Outgoing"]), f("name", "Sender"), f("recipient", "Recipient"), f("details", "Subject", "area"), f("refNo", "Reference number"), DATE, f("response", "Follow-up action", "area")]],
  task: ["Tasks", [f("name", "Task"), f("details", "Details", "area"), f("person", "Assigned to"), f("date", "Due date", "date")]],
};
const REASONS = ["Entered by mistake", "Duplicate", "Wrong details"];
const now = () => ({
  date: new Date().toLocaleDateString("en-CA"),
  time: new Date().toTimeString().slice(0, 5),
  direction: "Incoming",
});
const nice = (d) => (d ? new Date(`${d}T00:00`).toLocaleDateString(undefined, { dateStyle: "medium" }) : "");

export default function Records({ kind, setKind, startNew, onStarted }) {
  const { stamp } = useDesk();
  const [data, setData] = useState({ records: [], statuses: [], total: 0 });
  const [status, setStatus] = useState("All");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [title, fields] = KINDS[kind];

  const load = useCallback(async () => {
    try {
      const r = await API.get(`/secretary/records/${kind}`, { params: { q, page, status: status === "All" ? undefined : status } });
      setData(r.data);
    } catch (e) {
      toast.error(errorText(e));
    }
  }, [kind, q, page, status]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load, stamp]);

  useEffect(() => {
    if (startNew) { setForm(now()); onStarted(); }
  }, [startNew, onStarted]);

  const pickKind = (label) => {
    setKind(Object.keys(KINDS).find((k) => KINDS[k][0] === label));
    setStatus("All"); setQ(""); setPage(1); setData({ records: [], statuses: [], total: 0 });
  };
  const open = (r) => { setReason(""); setForm(r ? { ...r } : now()); };
  const set = (k) => (v) => setForm((x) => ({ ...x, [k]: v }));

  const run = async (request, done) => {
    setBusy(true);
    try {
      await request();
      toast.success(done);
      setForm(null);
      await load();
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const base = `/secretary/records/${kind}`;
  const save = (e) => {
    e.preventDefault();
    run(() => (form._id ? API.patch(`${base}/${form._id}`, form) : API.post(base, form)), "Saved");
  };
  const voidIt = (restore) =>
    run(() => API.patch(`${base}/${form._id}/void`, { restore, reason }), restore ? "Restored" : "Voided");
  const voided = !!form?.voidAt;

  return (
    <div className="space-y-3">
      <Chips list={Object.values(KINDS).map((k) => k[0])} value={title} onChange={pickKind} />
      <div className="flex gap-2">
        <input className={inp} type="search" placeholder={`Search ${title.toLowerCase()}`} value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <button className={btn} onClick={() => open()}>New</button>
      </div>
      <Chips list={["All", ...data.statuses, "Voided"]} value={status} onChange={(s) => { setStatus(s); setPage(1); }} />

      {data.records.length === 0 && <Empty>No records found.</Empty>}
      <div className="grid gap-2 md:grid-cols-2">
        {data.records.map((r) => (
          <button key={r._id} onClick={() => open(r)} className={`${card} !p-3 text-left flex justify-between gap-3 text-sm`}>
            <span className="min-w-0">
              <b>{r.name}</b>
              <small className="block text-slate-500 truncate">{[nice(r.date), r.time, r.details].filter(Boolean).join(" · ")}</small>
            </span>
            <small className="font-bold text-brand-orange-hover">{r.voidAt ? "Voided" : r.status}</small>
          </button>
        ))}
      </div>

      {data.total > 30 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <button className={alt} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {Math.ceil(data.total / 30)}</span>
          <button className={alt} disabled={page * 30 >= data.total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}

      {form && (
        <Sheet title={`${form._id ? "Edit" : "New"} ${kind}`} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-3">
            <fieldset disabled={voided || busy} className="space-y-3">
              {fields.map(([key, label, type]) =>
                Array.isArray(type) ? (
                  <Chips key={key} wrap list={type} value={form[key]} onChange={set(key)} />
                ) : type === "area" ? (
                  <label key={key} className="block text-sm font-semibold">
                    {label}
                    <textarea rows="3" className={`${inp} mt-1 font-normal`} value={form[key] || ""} onChange={(e) => set(key)(e.target.value)} />
                  </label>
                ) : (
                  <Field key={key} label={label} type={type} value={form[key] || ""} onChange={set(key)} />
                )
              )}
              <p className="text-sm font-semibold">Status</p>
              <Chips wrap list={data.statuses} value={form.status || data.statuses[0]} onChange={set("status")} />
            </fieldset>
            {!voided && <button disabled={busy} className={`${btn} w-full`}>Save</button>}
          </form>
          {form._id && (
            <div className="border-t border-slate-200 pt-3 space-y-2">
              {voided ? (
                <button disabled={busy} className={alt} onClick={() => voidIt(true)}>Restore record</button>
              ) : (
                <>
                  <p className="text-sm font-semibold">Remove this record</p>
                  <Chips wrap list={REASONS} value={reason} onChange={setReason} />
                  <button disabled={busy || !reason} className={`${alt} disabled:opacity-40`} onClick={() => voidIt(false)}>Void</button>
                </>
              )}
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
