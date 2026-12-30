// components/admin/SupportStaff.jsx — staff without a login: cleaners, cooks, guards
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, Field, inp, btn, oops } from "../library/kit";

const JOBS = ["Cleaner", "Cook", "Guard", "Driver", "Groundsman"];
const blank = { fullName: "", jobTitle: "", phone: "" };

function PersonModal({ person, onClose, onSaved }) {
  const [form, setForm] = useState({ ...blank, ...person });
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const send = async (body) => {
    setBusy(true);
    try {
      await (person._id ? API.patch(`/kitchen/support/${person._id}`, body) : API.post("/kitchen/support", body));
      toast.success("Saved");
      onSaved();
      onClose();
    } catch (err) {
      oops(err);
      setBusy(false);
    }
  };

  return (
    <Modal title={person._id ? person.fullName : "Add support staff"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        send({ fullName: form.fullName, jobTitle: form.jobTitle, phone: form.phone });
      }}>
        <Field label="Name">
          <input className={inp} required maxLength={80} value={form.fullName} onChange={(e) => set("fullName", e.target.value)} />
        </Field>
        <Field label="Job">
          <input className={inp} required maxLength={60} value={form.jobTitle} onChange={(e) => set("jobTitle", e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {JOBS.map((j) => (
            <button type="button" key={j} className={btn} onClick={() => set("jobTitle", j)}>{j}</button>
          ))}
        </div>
        <Field label="Phone (optional)">
          <input className={inp} type="tel" maxLength={20} value={form.phone} onChange={(e) => set("phone", e.target.value)} />
        </Field>
        <button className="min-h-[48px] w-full rounded-xl bg-orange-600 font-bold text-white disabled:opacity-60" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
        {person._id && (
          <button type="button" className={`${btn} w-full`} disabled={busy} onClick={() => send({ isActive: !person.isActive })}>
            {person.isActive ? "Deactivate" : "Activate"}
          </button>
        )}
      </form>
    </Modal>
  );
}

export default function SupportStaff() {
  const [staff, setStaff] = useState(null);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const load = useCallback(() => API.get("/kitchen/support").then((r) => setStaff(r.data.staff)).catch(oops), []);
  useEffect(() => { load(); }, [load]);

  if (!staff) return <p className="py-10 text-center text-slate-500">Loading…</p>;
  const q = search.trim().toLowerCase();
  const list = staff.filter((s) => `${s.fullName} ${s.jobTitle} ${s.phone}`.toLowerCase().includes(q));

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input className={`${inp} flex-1`} placeholder="Search name, job or phone" value={search}
          onChange={(e) => setSearch(e.target.value)} />
        <button className="shrink-0 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white" onClick={() => setEditing(blank)}>
          <i className="fa-solid fa-user-plus mr-2" />Add
        </button>
      </div>
      {!list.length && <p className="py-10 text-center text-slate-500">{staff.length ? "No one matches." : "No support staff yet."}</p>}
      <div className="grid gap-2 md:grid-cols-2">
        {list.map((s) => (
          <button key={s._id} onClick={() => setEditing(s)} className="rounded-2xl border border-slate-200 bg-white p-4 text-left">
            <p className="text-base font-bold">{s.fullName}</p>
            <p className="text-sm text-slate-600">{[s.jobTitle, s.phone].filter(Boolean).join(" · ")}</p>
            {!s.isActive && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600">Disabled</span>}
          </button>
        ))}
      </div>
      {editing && <PersonModal person={editing} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}
