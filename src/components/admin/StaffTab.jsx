// src/components/admin/StaffTab.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import ExportPreview from "../ExportPreview";
import { Chip } from "./exams/examKit";
import StaffFormModal from "./staff/StaffFormModal";
import TeachingLoadModal from "./staff/TeachingLoadModal";
import ResetPasswordModal from "./staff/ResetPasswordModal";
import CoverageModal from "./staff/CoverageModal";

const ROLE_STYLES = {
  admin: "bg-orange-50 text-orange-600",
  teacher: "bg-blue-50 text-blue-600",
  librarian: "bg-emerald-50 text-emerald-700",
  kitchen: "bg-amber-50 text-amber-800",
  gate: "bg-violet-50 text-violet-700",
  moderator: "bg-slate-100 text-slate-600",
};
const ROLES = [["ALL", "All roles"], ["admin", "Admin"], ["teacher", "Teacher"], ["librarian", "Librarian"], ["kitchen", "Kitchen"], ["gate", "Gate"], ["moderator", "Moderator"]];

const card = "bg-white rounded-xl border border-slate-200";
const field = "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Never";
const classOf = (t) => (t?.classTeacherOf ? `${t.classTeacherOf.name} ${t.classTeacherOf.stream || ""}`.trim() : "");

export default function StaffTab() {
  const { user } = useAuth();
  const myId = String(user?._id || user?.id || "");

  const [staff, setStaff] = useState([]);
  const [coverage, setCoverage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [teachingFor, setTeachingFor] = useState(null);
  const [resetFor, setResetFor] = useState(null);
  const [coverageOpen, setCoverageOpen] = useState(false);

  const loadStaff = useCallback(async () => {
    try {
      const res = await API.get("/auth/staff");
      setStaff(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load staff");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCoverage = useCallback(() => {
    API.get("/teachers/coverage").then((res) => setCoverage(res.data)).catch(() => {});
  }, []);

  const refresh = useCallback(() => {
    loadStaff();
    loadCoverage();
  }, [loadStaff, loadCoverage]);
  useEffect(() => { refresh(); }, [refresh]);

  const toggleStatus = async (s) => {
    const verb = s.isActive ? "deactivate" : "activate";
    if (!window.confirm(`Do you want to ${verb} ${s.fullName}?`)) return;
    try {
      await API.patch(`/auth/staff/${s.id}/status`);
      toast.success(`Account ${s.isActive ? "deactivated" : "activated"}`);
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update status");
    }
  };

  const toggleLibrarian = async (s) => {
    try {
      await API.patch(`/library/staff/${s.id}`, { librarian: !s.extraRoles?.includes("librarian") });
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed");
    }
  };

  const toggleKitchen = async (s) => {
    try {
      await API.patch(`/kitchen/access/${s.id}`, { kitchen: !s.extraRoles?.includes("kitchen") });
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed");
    }
  };

  const toggleGate = async (s) => {
    try {
      await API.patch(`/gate/access/${s.id}`, { gate: !s.extraRoles?.includes("gate") });
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed");
    }
  };

  const openAdd = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (s) => { setEditing(s); setFormOpen(true); };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((s) => {
      if (roleFilter !== "ALL" && s.role !== roleFilter) return false;
      if (!q) return true;
      return [s.fullName, s.email, s.phone, s.moderatorTitle, s.teacher?.staffId]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [staff, search, roleFilter]);

  const counts = {
    total: staff.length,
    active: staff.filter((s) => s.isActive).length,
    teachers: staff.filter((s) => s.role === "teacher").length,
    moderators: staff.filter((s) => s.role === "moderator").length,
  };

  const exportRows = filtered.map((s) => [
    s.fullName, s.role, s.moderatorTitle, s.teacher?.staffId, s.email, s.phone,
    s.isActive ? "Active" : "Disabled", s.teacher?.assignmentCount, classOf(s.teacher),
  ].map((v) => (v === undefined || v === null || v === "" ? "—" : v)));

  const gaps = coverage?.uncovered || 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Staff &amp; Roles</h2>
          <p className="text-xs text-slate-500">Accounts, access and who teaches what</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <ExportPreview
            title="Staff list"
            columns={["Name", "Role", "Title", "Staff ID", "Email", "Phone", "Status", "Subjects taught", "Class teacher of"]}
            rows={exportRows}
            disabled={loading}
          />
          <button onClick={openAdd} className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-4 py-2 rounded-lg">
            <i className="fa-solid fa-user-plus" />Add staff
          </button>
        </div>
      </div>

      {gaps > 0 && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <span>
            <i className="fa-solid fa-triangle-exclamation mr-1.5" />
            <b>{gaps}</b> class subject{gaps === 1 ? " has" : "s have"} no teacher, so no one can enter marks for {gaps === 1 ? "it" : "them"}.
          </span>
          <button onClick={() => setCoverageOpen(true)} className="font-semibold underline">View gaps</button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Stat label="Total staff" value={counts.total} />
        <Stat label="Active" value={counts.active} tone="text-emerald-600" />
        <Stat label="Teachers" value={counts.teachers} />
        <Stat label="Moderators" value={counts.moderators} />
        <Stat label="Subjects w/o teacher" value={coverage ? gaps : "—"} tone={gaps > 0 ? "text-red-600" : "text-emerald-600"} onClick={() => setCoverageOpen(true)} />
      </div>

      <div className={`${card} p-3 space-y-2`}>
        <div className="relative">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
          <input placeholder="Search name, staff ID, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} className={`${field} w-full pl-9`} />
        </div>
        <div className="flex flex-wrap gap-2">
          {ROLES.map(([key, label]) => <Chip key={key} on={roleFilter === key} onClick={() => setRoleFilter(key)}>{label}</Chip>)}
        </div>
      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                {["Name", "Role", "Contact", "Teaching load", "Status", "Actions"].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400">Loading…</td></tr>
              ) : !filtered.length ? (
                <tr><td colSpan={6} className="py-12 text-center text-slate-500 text-sm">No staff match your filters.</td></tr>
              ) : (
                filtered.map((s) => {
                  const isSelf = String(s.id) === myId;
                  const t = s.teacher;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3 min-w-[12rem]">
                          <div className="w-8 h-8 shrink-0 rounded-full bg-orange-100 text-orange-600 font-bold flex items-center justify-center text-[11px]">
                            {(s.fullName || "?").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold">{s.fullName}{isSelf && <span className="text-slate-400 font-normal"> (you)</span>}</p>
                            {(t?.staffId || s.moderatorTitle) && <p className="text-[10px] text-slate-400 font-mono">{t?.staffId || s.moderatorTitle}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize ${ROLE_STYLES[s.role] || "bg-slate-100 text-slate-600"}`}>
                          {s.role === "moderator" ? s.moderatorTitle || "Moderator" : s.role}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {s.email || s.phone || "—"}
                        <p className="text-[10px] text-slate-400">Last sign-in: {fmtDate(s.lastLoginAt)}</p>
                      </td>
                      <td className="px-5 py-3">
                        {s.role === "teacher" ? (
                          <div>
                            {t?.assignmentCount
                              ? <p>{t.assignmentCount} class subject{t.assignmentCount === 1 ? "" : "s"}</p>
                              : <p className="text-amber-600 font-semibold">None assigned</p>}
                            {classOf(t) && <p className="text-[10px] text-orange-600 font-semibold">Class teacher · {classOf(t)}</p>}
                          </div>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${s.isActive ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>
                          {s.isActive ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap space-x-3">
                        <button onClick={() => openEdit(s)} title="Edit" className="text-slate-400 hover:text-orange-600"><i className="fa-solid fa-pen-to-square" /></button>
                        {s.role === "teacher" && t && (
                          <button onClick={() => setTeachingFor(s)} title="Teaching load" className="text-slate-400 hover:text-orange-600"><i className="fa-solid fa-chalkboard-user" /></button>
                        )}
                        {s.role === "teacher" && (
                          <button onClick={() => toggleLibrarian(s)} title="Also librarian"
                            className={s.extraRoles?.includes("librarian") ? "text-orange-600" : "text-slate-400"}>
                            <i className="fa-solid fa-book-bookmark" />
                          </button>
                        )}
                        {user?.role === "admin" && ["teacher", "moderator"].includes(s.role) && (
                          <button onClick={() => toggleKitchen(s)} title="Also kitchen"
                            className={s.extraRoles?.includes("kitchen") ? "text-orange-600" : "text-slate-400"}>
                            <i className="fa-solid fa-utensils" />
                          </button>
                        )}
                        {user?.role === "admin" && ["teacher", "moderator"].includes(s.role) && (
                          <button onClick={() => toggleGate(s)} title="Also gate"
                            className={s.extraRoles?.includes("gate") ? "text-orange-600" : "text-slate-400"}>
                            <i className="fa-solid fa-door-open" />
                          </button>
                        )}
                        {!isSelf && (
                          <>
                            <button onClick={() => setResetFor(s)} title="Reset password" className="text-slate-400 hover:text-orange-600"><i className="fa-solid fa-key" /></button>
                            <button onClick={() => toggleStatus(s)} className="px-3 py-1.5 border border-slate-300 rounded-lg text-[11px] font-semibold hover:bg-slate-50">
                              {s.isActive ? "Deactivate" : "Activate"}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-slate-200 text-xs text-slate-500">Showing {filtered.length} of {staff.length}</div>
      </div>

      {formOpen && (
        <StaffFormModal staff={editing} isSelf={!!editing && String(editing.id) === myId} onClose={() => setFormOpen(false)} onSaved={refresh} />
      )}
      {teachingFor && <TeachingLoadModal staff={teachingFor} onClose={() => setTeachingFor(null)} onSaved={refresh} />}
      {resetFor && <ResetPasswordModal staff={resetFor} onClose={() => setResetFor(null)} />}
      {coverageOpen && <CoverageModal onClose={() => setCoverageOpen(false)} />}
    </div>
  );
}

function Stat({ label, value, tone = "", onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={`${card} p-4 text-left ${onClick ? "hover:border-orange-300 transition" : ""}`}>
      <p className="text-[11px] font-semibold text-slate-500 uppercase">{label}</p>
      <h3 className={`text-2xl font-bold mt-1 ${tone}`}>{value}</h3>
    </Tag>
  );
}
