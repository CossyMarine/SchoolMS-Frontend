// src/components/admin/StaffTab.jsx
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const PERMISSIONS = [
  ["admissions", "Admissions"],
  ["fees", "Fees"],
  ["remedialFees", "Remedial fees"],
  ["messaging", "Messaging"],
  ["attendance", "Attendance"],
  ["results", "Results"],
  ["library", "Library"],
  ["staffManagement", "Staff management"],
  ["settings", "Settings"],
];

const ROLE_STYLES = {
  admin: "bg-orange-50 text-orange-600",
  teacher: "bg-blue-50 text-blue-600",
  librarian: "bg-emerald-50 text-emerald-700",
  moderator: "bg-slate-100 text-slate-600",
};

const card = "bg-white rounded-xl border border-slate-200";
const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";
const field =
  "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";

const blankForm = {
  fullName: "", method: "email", contact: "", password: "",
  role: "teacher", moderatorTitle: "", staffId: "",
};

export default function StaffTab() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);

  const load = async () => {
    try {
      const res = await API.get("/auth/staff");
      setStaff(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load staff");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const toggleStatus = async (s) => {
    const verb = s.isActive ? "deactivate" : "activate";
    if (!confirm(`Do you want to ${verb} ${s.fullName}?`)) return;
    try {
      await API.patch(`/auth/staff/${s.id}/status`);
      toast.success(`Account ${s.isActive ? "deactivated" : "activated"}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update status");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((s) => {
      if (roleFilter !== "ALL" && s.role !== roleFilter) return false;
      if (!q) return true;
      return [s.fullName, s.email, s.phone, s.moderatorTitle]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(q));
    });
  }, [staff, search, roleFilter]);

  const counts = {
    total: staff.length,
    active: staff.filter((s) => s.isActive).length,
    teachers: staff.filter((s) => s.role === "teacher").length,
    moderators: staff.filter((s) => s.role === "moderator").length,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Staff &amp; Roles</h2>
          <p className="text-xs text-slate-500">Create accounts and control who can access what</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-4 py-2 rounded-lg print:hidden"
        >
          <i className="fa-solid fa-user-plus" />Add staff
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Total staff" value={counts.total} />
        <Stat label="Active" value={counts.active} tone="text-emerald-600" />
        <Stat label="Teachers" value={counts.teachers} />
        <Stat label="Moderators" value={counts.moderators} />
      </div>

      <div className={`${card} p-3 flex flex-wrap gap-2 items-center`}>
        <div className="relative flex-1 min-w-[200px]">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
          <input
            placeholder="Search name, email or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${field} w-full pl-9`}
          />
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className={field}>
          <option value="ALL">All roles</option>
          <option value="admin">Admin</option>
          <option value="teacher">Teacher</option>
          <option value="librarian">Librarian</option>
          <option value="moderator">Moderator</option>
        </select>
      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Contact</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Loading…</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 text-sm">
                    <i className="fa-solid fa-users-slash text-2xl text-slate-300 mb-2 block" />
                    No staff match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 shrink-0 rounded-full bg-orange-100 text-orange-600 font-bold flex items-center justify-center text-[11px]">
                          {(s.fullName || "?").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                        </div>
                        <p className="font-semibold">{s.fullName}</p>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize ${ROLE_STYLES[s.role] || "bg-slate-100 text-slate-600"}`}>
                        {s.role === "moderator" ? s.moderatorTitle || "Moderator" : s.role}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{s.email || s.phone || "—"}</td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${s.isActive ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
                        {s.isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={() => toggleStatus(s)}
                        className="px-3 py-1.5 border border-slate-300 rounded-lg text-[11px] font-semibold hover:bg-slate-50"
                      >
                        {s.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-slate-200 text-xs text-slate-500">
          Showing {filtered.length} of {staff.length}
        </div>
      </div>

      {modalOpen && <AddStaffModal onClose={() => setModalOpen(false)} onCreated={load} />}
    </div>
  );
}

function Stat({ label, value, tone = "" }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-[11px] font-semibold text-slate-500 uppercase">{label}</p>
      <h3 className={`text-2xl font-bold mt-1 ${tone}`}>{value}</h3>
    </div>
  );
}

function AddStaffModal({ onClose, onCreated }) {
  const [form, setForm] = useState(blankForm);
  const [permissions, setPermissions] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleCreate = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setSaving(true);
    try {
      await API.post("/auth/staff", { ...form, permissions });
      toast.success("Staff account created");
      onCreated();
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to create account";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold">Add staff account</h3>
            <p className="text-xs text-slate-500">They can sign in with the email or phone you enter.</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2">
              <i className="fa-solid fa-circle-exclamation mr-1.5" />{error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={lbl}>Full name</label>
              <input required value={form.fullName} onChange={(e) => set("fullName", e.target.value)} className={inp} />
            </div>
            <div>
              <label className={lbl}>Role</label>
              <select value={form.role} onChange={(e) => set("role", e.target.value)} className={inp}>
                <option value="teacher">Teacher</option>
                <option value="librarian">Librarian</option>
                <option value="moderator">Moderator</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>

          {form.role === "teacher" && (
            <div>
              <label className={lbl}>Staff ID</label>
              <input required value={form.staffId} onChange={(e) => set("staffId", e.target.value)} placeholder="e.g. EMP-06" className={inp} />
            </div>
          )}
          {form.role === "moderator" && (
            <div>
              <label className={lbl}>Title</label>
              <input value={form.moderatorTitle} onChange={(e) => set("moderatorTitle", e.target.value)} placeholder="e.g. Deputy Principal, Bursar" className={inp} />
            </div>
          )}

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={lbl}>Sign in with</label>
              <select value={form.method} onChange={(e) => set("method", e.target.value)} className={inp}>
                <option value="email">Email</option>
                <option value="phone">Phone</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className={lbl}>{form.method === "email" ? "Email" : "Phone"}</label>
              <input
                required
                type={form.method === "email" ? "email" : "tel"}
                value={form.contact}
                onChange={(e) => set("contact", e.target.value)}
                className={inp}
              />
            </div>
          </div>

          <div>
            <label className={lbl}>Temporary password</label>
            <input required type="password" minLength={8} value={form.password} onChange={(e) => set("password", e.target.value)} className={inp} />
            <p className="text-[10px] text-slate-400 mt-1">At least 8 characters. Share it with them securely.</p>
          </div>

          {form.role === "moderator" && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <p className="text-[11px] font-bold text-slate-600 uppercase mb-2">Module access</p>
              <div className="grid grid-cols-2 gap-2">
                {PERMISSIONS.map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      className="accent-orange-500"
                      checked={!!permissions[key]}
                      onChange={(e) => setPermissions((p) => ({ ...p, [key]: e.target.checked }))}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-lg disabled:opacity-60">
              {saving ? "Creating…" : "Create account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
