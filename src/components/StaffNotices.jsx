// src/components/StaffNotices.jsx
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../api/axios";

const TAGS = ["Exams", "Staff", "Fees", "Duty", "General"];
const EMPTY = { tag: "General", title: "", body: "" };
const input = "w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white";
const pill = (on) => `text-xs px-3 py-1.5 rounded-full border ${on ? "bg-orange-500 text-white border-orange-500" : "bg-white border-slate-300"}`;

export default function StaffNotices() {
  const [notices, setNotices] = useState([]);
  const [filter, setFilter] = useState("All");
  const [form, setForm] = useState(null);
  const [confirming, setConfirming] = useState(null);

  const run = async (action) => {
    try {
      await action();
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong");
    }
  };

  const load = useCallback(
    () => run(async () => setNotices((await API.get("/notices")).data.notices)),
    []
  );

  useEffect(() => { load(); }, [load]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const publish = (e) => {
    e.preventDefault();
    run(async () => {
      await API.post("/notices", form);
      setForm(null);
      await load();
      toast.success("Notice published");
    });
  };

  const readAll = () => run(async () => { await API.patch("/notices/read-all"); await load(); });

  const remove = (id) => run(async () => {
    await API.delete(`/notices/${id}`);
    setConfirming(null);
    await load();
  });

  const shown = notices.filter((n) => filter === "All" || n.tag === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-bold flex-1">Staff Notices</h2>
        <button onClick={readAll} className="border border-slate-300 bg-white text-xs font-semibold px-3 py-2 rounded-lg">
          Mark all as read
        </button>
        <button onClick={() => setForm(form ? null : EMPTY)} className="bg-orange-500 text-white text-xs font-bold px-3 py-2 rounded-lg">
          {form ? "Cancel" : "Post notice"}
        </button>
      </div>

      {form && (
        <form onSubmit={publish} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {TAGS.map((t) => (
              <button type="button" key={t} onClick={() => setForm((f) => ({ ...f, tag: t }))} className={pill(form.tag === t)}>{t}</button>
            ))}
          </div>
          <input required maxLength={120} value={form.title} onChange={set("title")} placeholder="Title" className={input} />
          <textarea required maxLength={2000} rows={3} value={form.body} onChange={set("body")} placeholder="Details for staff…" className={input} />
          <button className="w-full bg-orange-500 text-white text-sm font-bold py-2.5 rounded-lg">Publish notice</button>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {["All", ...TAGS].map((t) => (
          <button key={t} onClick={() => setFilter(t)} className={pill(filter === t)}>{t}</button>
        ))}
      </div>

      {shown.length === 0 && <p className="text-sm text-slate-400">No notices.</p>}
      {shown.map((n) => (
        <div key={n._id} className={`rounded-xl border p-4 ${n.isRead ? "bg-white border-slate-200" : "bg-orange-50 border-orange-200"}`}>
          <div className="flex justify-between gap-3">
            <span className="text-[11px] font-bold uppercase text-orange-600">{n.tag}</span>
            {n.canDelete && (confirming === n._id ? (
              <span className="flex gap-3 text-xs font-bold">
                <button onClick={() => remove(n._id)} className="text-red-600">Delete</button>
                <button onClick={() => setConfirming(null)} className="text-slate-500">Keep</button>
              </span>
            ) : (
              <button onClick={() => setConfirming(n._id)} aria-label="Delete" className="text-slate-400 hover:text-red-600">
                <i className="fa-solid fa-trash" />
              </button>
            ))}
          </div>
          <h4 className="font-bold text-sm">{n.title}</h4>
          <p className="text-xs text-slate-600 whitespace-pre-line">{n.body}</p>
          <p className="text-[11px] text-slate-400 mt-2">
            {n.postedByName} · {new Date(n.createdAt).toLocaleDateString()}
          </p>
        </div>
      ))}
    </div>
  );
}
