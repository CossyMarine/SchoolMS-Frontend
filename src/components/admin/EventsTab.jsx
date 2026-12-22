import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const EMPTY = { title: "", date: "", details: "" };
const input = "w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white";
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");

export default function EventsTab() {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => API.get("/events").then((res) => setEvents(res.data.events)).catch(fail), []);
  useEffect(() => { load(); }, [load]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const add = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.post("/events", form);
      setForm(EMPTY);
      await load();
      toast.success("Event added");
    } catch (err) {
      fail(err);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this event?")) return;
    try {
      await API.delete(`/events/${id}`);
      await load();
    } catch (err) {
      fail(err);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6 items-start">
      <form onSubmit={add} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h3 className="font-bold text-sm">New event</h3>
        <input required maxLength={120} value={form.title} onChange={set("title")} placeholder="Title" className={input} />
        <input required type="date" value={form.date} onChange={set("date")} className={input} />
        <textarea maxLength={500} rows={3} value={form.details} onChange={set("details")} placeholder="Details (optional)" className={input} />
        <button disabled={saving} className="w-full bg-orange-500 disabled:opacity-60 text-white text-sm font-bold py-2.5 rounded-lg">
          {saving ? "Adding…" : "Add event"}
        </button>
      </form>
      <div className="space-y-3">
        {!events.length && <p className="text-sm text-slate-400">No upcoming events.</p>}
        {events.map((ev) => (
          <div key={ev._id} className="bg-white border border-slate-200 rounded-xl p-4 flex justify-between gap-3">
            <div>
              <h4 className="font-bold text-sm">{ev.title}</h4>
              <p className="text-xs text-slate-500">{ev.date} {ev.details}</p>
            </div>
            <button onClick={() => remove(ev._id)} title="Delete" className="text-slate-400 hover:text-red-600">
              <i className="fa-solid fa-trash" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
