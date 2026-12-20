// src/components/admin/settings/FeeTypesSection.jsx
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const card = "bg-white rounded-xl border border-slate-200";
const lbl = "block text-[10px] font-bold uppercase text-slate-500 mb-1";
const inp =
  "w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";

export default function FeeTypesSection({ school, onChanged }) {
  const types = school.feeTypes || [];
  const [editing, setEditing] = useState(null); // null | "new" | fee type
  const [form, setForm] = useState({ name: "", code: "", isRecurringPerTerm: true });
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setForm({ name: "", code: "", isRecurringPerTerm: true });
    setEditing("new");
  };
  const openEdit = (t) => {
    setForm({ name: t.name, code: t.code || "", isRecurringPerTerm: t.isRecurringPerTerm !== false });
    setEditing(t);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Fee type name is required");
    setSaving(true);
    try {
      if (editing === "new") await API.post("/settings/fee-types", form);
      else await API.patch(`/settings/fee-types/${editing._id}`, form);
      toast.success(editing === "new" ? "Fee type added" : "Fee type updated");
      setEditing(null);
      onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save fee type");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (t) => {
    if (!confirm(`Delete "${t.name}"?`)) return;
    try {
      await API.delete(`/settings/fee-types/${t._id}`);
      toast.success("Fee type deleted");
      onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete fee type");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-bold text-sm">Fee types</h3>
          <p className="text-xs text-slate-500">
            The line items on a student's invoice (tuition, transport, …). Amounts are set per class when you generate invoices in Fees.
          </p>
        </div>
        {!editing && (
          <button onClick={openNew} className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-3 py-2 rounded-lg">
            <i className="fa-solid fa-plus mr-1.5" />Add fee type
          </button>
        )}
      </div>

      {editing && (
        <form onSubmit={save} className={`${card} p-5 border-orange-300 space-y-4`}>
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm">{editing === "new" ? "New fee type" : `Edit ${editing.name}`}</h4>
            <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700">
              <i className="fa-solid fa-xmark text-lg" />
            </button>
          </div>
          <div className="grid sm:grid-cols-[1fr_120px_180px] gap-3">
            <div>
              <label className={lbl}>Name</label>
              <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Tuition" className={inp} />
            </div>
            <div>
              <label className={lbl}>Code</label>
              <input value={form.code} maxLength={8} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} placeholder="TUI" className={`${inp} uppercase`} />
            </div>
            <div>
              <label className={lbl}>Charged</label>
              <select
                value={form.isRecurringPerTerm ? "term" : "once"}
                onChange={(e) => setForm((f) => ({ ...f, isRecurringPerTerm: e.target.value === "term" }))}
                className={inp}
              >
                <option value="term">Every term</option>
                <option value="once">Once a year</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-lg disabled:opacity-60">
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      )}

      <div className={`${card} overflow-hidden`}>
        {types.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            <i className="fa-solid fa-receipt text-2xl text-slate-300 mb-2 block" />
            No fee types yet. Add at least one (e.g. Tuition) before generating invoices.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Code</th>
                <th className="px-5 py-3">Charged</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {types.map((t) => (
                <tr key={t._id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-semibold">{t.name}</td>
                  <td className="px-5 py-3 font-mono text-slate-500">{t.code || "—"}</td>
                  <td className="px-5 py-3">{t.isRecurringPerTerm === false ? "Once a year" : "Every term"}</td>
                  <td className="px-5 py-3 text-right space-x-3">
                    <button onClick={() => openEdit(t)} title="Edit" className="text-slate-400 hover:text-orange-600">
                      <i className="fa-solid fa-pen-to-square" />
                    </button>
                    <button onClick={() => remove(t)} title="Delete" className="text-slate-400 hover:text-red-600">
                      <i className="fa-solid fa-trash" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
