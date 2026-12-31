import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { ClassPicker, ErrorBox, Skeleton, card, errorText, get, input, nice, primary, useClasses } from "./shared";

const EMPTY = { title: "", type: "half_term", start: "", end: "", attendanceRequired: false };

export default function CalendarEntries() {
  const client = useQueryClient();
  const classes = useClasses();
  const entries = useQuery({ queryKey: ["entries"], queryFn: () => get("/calendar/entries").then((d) => d.entries) });
  const overview = useQuery({ queryKey: ["att-overview"], queryFn: () => get("/attendance/overview") });
  const [form, setForm] = useState(EMPTY);
  const [sel, setSel] = useState({ classId: "", stream: "" });
  const [startDate, setStartDate] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const run = async (request, message) => {
    try {
      await request();
      toast.success(message);
      client.invalidateQueries();
      return true;
    } catch (err) {
      toast.error(errorText(err));
      return false;
    }
  };

  const add = async (e) => {
    e.preventDefault();
    const body = { ...form, end: form.end || form.start, classId: sel.classId || undefined, stream: sel.stream };
    if (await run(() => API.post("/calendar/entries", body), "Added to calendar")) setForm(EMPTY);
  };

  return (
    <div className="space-y-4">
      <div className={`${card} p-4 space-y-2`}>
        <h3 className="text-sm font-bold">Registers required from</h3>
        <p className="text-xs text-slate-500">
          {overview.data?.enforcingFrom ? `Currently ${nice(overview.data.enforcingFrom)}.` : "Not set."} Earlier days are never counted as skipped.
        </p>
        <div className="flex gap-2">
          <input type="date" aria-label="Start date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={input} />
          <button disabled={!startDate} onClick={() => run(() => API.put("/calendar/start-date", { date: startDate }), "Start date saved")} className={primary}>Save date</button>
        </div>
      </div>

      <form onSubmit={add} className={`${card} p-4 space-y-2`}>
        <h3 className="text-sm font-bold">Half-terms, holidays and events</h3>
        <div className="flex flex-wrap gap-2">
          <input required maxLength={120} placeholder="Title" value={form.title} onChange={(e) => set("title", e.target.value)} className={input} />
          <select aria-label="Type" value={form.type} onChange={(e) => set("type", e.target.value)} className={input}>
            <option value="half_term">Half-term</option>
            <option value="holiday">Holiday</option>
            <option value="closure">Closure</option>
            <option value="event">Event</option>
          </select>
          <input required type="date" aria-label="From" value={form.start} onChange={(e) => set("start", e.target.value)} className={input} />
          <input type="date" aria-label="To" min={form.start} value={form.end} onChange={(e) => set("end", e.target.value)} className={input} />
        </div>
        <ClassPicker classes={classes.data} value={sel} onChange={setSel} allowAll />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.attendanceRequired} onChange={(e) => set("attendanceRequired", e.target.checked)} />
          Teachers must still take the register
        </label>
        <button type="submit" className={primary}>Add to calendar</button>
      </form>

      {entries.isLoading ? <Skeleton /> : entries.isError ? <ErrorBox error={entries.error} retry={entries.refetch} /> : (
        <div className={`${card} divide-y divide-slate-100`}>
          {entries.data.length === 0 && <p className="p-4 text-sm text-slate-500">Nothing added yet.</p>}
          {entries.data.map((x) => (
            <div key={x._id} className="flex justify-between gap-2 px-4 py-3 text-sm">
              <span>
                <span className="font-medium">{x.title}</span>
                <span className="block text-xs text-slate-500">
                  {nice(x.start)}{x.end !== x.start && ` to ${nice(x.end)}`}, {x.class ? `${classes.data?.find((c) => c._id === x.class)?.name || "class"} ${x.stream}` : "whole school"}
                </span>
              </span>
              <button onClick={() => confirm(`Delete ${x.title}?`) && run(() => API.delete(`/calendar/entries/${x._id}`), "Deleted")} className="text-red-600 text-xs font-semibold">
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
