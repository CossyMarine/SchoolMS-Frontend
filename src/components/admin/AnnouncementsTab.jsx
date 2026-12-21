// src/components/admin/AnnouncementsTab.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const EMPTY = { title: "", body: "", category: "Notice" };
const CATEGORIES = ["Notice", "Admissions", "Exams", "Events", "Fees"];
const input = "w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white";

export default function AnnouncementsTab() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    API.get("/public/school-info")
      .then((res) => setItems(res.data.landingPage?.announcements || []))
      .catch(() => toast.error("Couldn't load announcements"));
  }, []);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const publish = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await API.post("/settings/announcements", form);
      setItems(res.data.announcements);
      setForm(EMPTY);
      toast.success("Announcement published");
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't publish");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Remove this announcement?")) return;
    try {
      const res = await API.delete(`/settings/announcements/${id}`);
      setItems(res.data.announcements);
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't remove");
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6 items-start">
      <form onSubmit={publish} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <h3 className="font-bold text-sm">New announcement</h3>
        <select value={form.category} onChange={set("category")} className={input}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input required maxLength={120} value={form.title} onChange={set("title")} placeholder="Title" className={input} />
        <textarea required maxLength={1000} rows={5} value={form.body} onChange={set("body")} placeholder="Message" className={input} />
        <button
          disabled={saving}
          className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-sm font-bold py-2.5 rounded-lg"
        >
          {saving ? "Publishing…" : "Publish"}
        </button>
      </form>

      <div className="space-y-3">
        {items.length === 0 && <p className="text-sm text-slate-400">No announcements yet.</p>}
        {items.map((a) => (
          <div key={a._id} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex justify-between gap-3">
              <span className="text-[11px] font-bold uppercase text-orange-600">{a.category}</span>
              <button onClick={() => remove(a._id)} title="Remove" className="text-slate-400 hover:text-red-600">
                <i className="fa-solid fa-trash" />
              </button>
            </div>
            <h4 className="font-bold text-sm">{a.title}</h4>
            <p className="text-xs text-slate-600 whitespace-pre-line">{a.body}</p>
            <p className="text-[11px] text-slate-400 mt-2">{new Date(a.postedAt).toLocaleDateString()}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
