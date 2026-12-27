// src/components/admin/staff/StaffFormModal.jsx
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { useAuth } from "../../../hooks/useAuth";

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

const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500 disabled:bg-slate-100 disabled:text-slate-500";

export default function StaffFormModal({ staff, isSelf, onClose, onSaved }) {
  const isEdit = !!staff;
  const { user } = useAuth();
  const wasLibrarian = !!staff?.extraRoles?.includes("librarian");
  const [librarian, setLibrarian] = useState(wasLibrarian);
  const wasKitchen = !!staff?.extraRoles?.includes("kitchen");
  const [kitchen, setKitchen] = useState(wasKitchen);
  const wasGate = !!staff?.extraRoles?.includes("gate");
  const [gate, setGate] = useState(wasGate);

  const [form, setForm] = useState({
    fullName: staff?.fullName || "",
    role: staff?.role || "teacher",
    staffId: staff?.teacher?.staffId || "",
    moderatorTitle: staff?.moderatorTitle || "",
    // create
    method: "email",
    contact: "",
    password: "",
    // edit
    email: staff?.email || "",
    phone: staff?.phone || "",
  });
  const [permissions, setPermissions] = useState({ ...(staff?.permissions || {}) });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const fail = (msg) => { setError(msg); toast.error(msg); };
  const canSwitch = ["teacher", "moderator"].includes(form.role);

  const saveAccess = async (id) => {
    if (user?.role !== "admin") return;
    const changes = [];
    if (form.role === "teacher" && librarian !== wasLibrarian) changes.push(["/library/staff", { librarian }]);
    if (canSwitch && kitchen !== wasKitchen) changes.push(["/kitchen/access", { kitchen }]);
    if (canSwitch && gate !== wasGate) changes.push(["/gate/access", { gate }]);
    if (!changes.length) return;
    if (!id) return toast.error("Staff saved. Edit them to turn on extra access");
    try {
      for (const [url, body] of changes) await API.patch(`${url}/${id}`, body);
    } catch (err) {
      toast.error(err.response?.data?.message || "Staff saved, but extra access failed");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isEdit && form.password.length < 8) return fail("Password must be at least 8 characters");
    if (isEdit && !form.email.trim() && !form.phone.trim()) {
      return fail("Keep at least an email or a phone number so they can sign in");
    }

    setSaving(true);
    try {
      if (isEdit) {
        await API.patch(`/auth/staff/${staff.id}`, {
          fullName: form.fullName,
          role: isSelf ? undefined : form.role,
          email: form.email,
          phone: form.phone,
          staffId: form.role === "teacher" ? form.staffId : undefined,
          moderatorTitle: form.role === "moderator" ? form.moderatorTitle : undefined,
          permissions: form.role === "moderator" ? permissions : undefined,
        });
        toast.success("Staff member updated");
        await saveAccess(staff.id);
      } else {
        const res = await API.post("/auth/staff", {
          fullName: form.fullName,
          role: form.role,
          method: form.method,
          contact: form.contact,
          password: form.password,
          staffId: form.staffId,
          moderatorTitle: form.moderatorTitle,
          permissions,
        });
        toast.success("Staff account created");
        const created = res.data.user || res.data.staff || res.data;
        await saveAccess(created.id || created._id);
      }
      onSaved();
      onClose();
    } catch (err) {
      fail(err.response?.data?.message || "Failed to save staff member");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold">{isEdit ? "Edit staff member" : "Add staff account"}</h3>
            <p className="text-xs text-slate-500">
              {isEdit ? "Changes apply the next time they load the portal." : "They can sign in with the email or phone you enter."}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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
              <select
                value={form.role}
                disabled={isSelf}
                onChange={(e) => set("role", e.target.value)}
                className={inp}
              >
                <option value="teacher">Teacher</option>
                <option value="librarian">Librarian</option>
                <option value="kitchen">Kitchen</option>
                <option value="gate">Gate (watchman)</option>
                <option value="moderator">Moderator</option>
                <option value="admin">Admin</option>
              </select>
              {isSelf && <p className="text-[10px] text-slate-400 mt-1">You can't change your own role.</p>}
            </div>
          </div>

          {form.role === "teacher" && (
            <div>
              <label className={lbl}>Staff ID</label>
              <input required value={form.staffId} onChange={(e) => set("staffId", e.target.value)} placeholder="e.g. EMP-06" className={inp} />
            </div>
          )}
          {form.role === "teacher" && user?.role === "admin" && (
            <label className="flex items-center gap-2 text-xs font-semibold bg-orange-50 border border-orange-200 rounded-lg p-3">
              <input type="checkbox" className="accent-orange-500" checked={librarian}
                onChange={(e) => setLibrarian(e.target.checked)} />
              Also a librarian (can switch to the Librarian dashboard)
            </label>
          )}
          {canSwitch && user?.role === "admin" && (
            <label className="flex items-center gap-2 text-xs font-semibold bg-orange-50 border border-orange-200 rounded-lg p-3">
              <input type="checkbox" className="accent-orange-500" checked={kitchen}
                onChange={(e) => setKitchen(e.target.checked)} />
              Also runs the kitchen (can switch to the Kitchen dashboard)
            </label>
          )}
          {canSwitch && user?.role === "admin" && (
            <label className="flex items-center gap-2 text-xs font-semibold bg-orange-50 border border-orange-200 rounded-lg p-3">
              <input type="checkbox" className="accent-orange-500" checked={gate}
                onChange={(e) => setGate(e.target.checked)} />
              Also does gate duty (can switch to the Gate dashboard)
            </label>
          )}
          {form.role === "moderator" && (
            <div>
              <label className={lbl}>Title</label>
              <input value={form.moderatorTitle} onChange={(e) => set("moderatorTitle", e.target.value)} placeholder="e.g. Deputy Principal, Bursar" className={inp} />
            </div>
          )}

          {isEdit ? (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={lbl}>Email</label>
                <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} className={inp} />
              </div>
              <div>
                <label className={lbl}>Phone</label>
                <input type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} className={inp} />
              </div>
              <p className="col-span-2 text-[10px] text-slate-400 -mt-2">
                They can sign in with either. At least one is required.
              </p>
            </div>
          ) : (
            <>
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
            </>
          )}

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
              {saving ? "Saving…" : isEdit ? "Save changes" : "Create account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
