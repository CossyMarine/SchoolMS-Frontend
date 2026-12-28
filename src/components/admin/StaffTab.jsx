// src/components/admin/StaffTab.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import ExportPreview from "../ExportPreview";
import { Chip } from "./exams/examKit";
import StaffFormModal from "./staff/StaffFormModal";
import StaffProfileModal from "./staff/StaffProfileModal";
import TeachingLoadModal from "./staff/TeachingLoadModal";
import ResetPasswordModal from "./staff/ResetPasswordModal";
import CoverageModal from "./staff/CoverageModal";

const ROLE_STYLES = {
  admin: "bg-orange-50 text-orange-700",
  teacher: "bg-blue-50 text-blue-700",
  librarian: "bg-emerald-50 text-emerald-700",
  kitchen: "bg-amber-50 text-amber-800",
  gate: "bg-violet-50 text-violet-700",
  moderator: "bg-slate-100 text-slate-700",
};
const ROLES = [["ALL", "All roles"], ["admin", "Admin"], ["teacher", "Teacher"], ["librarian", "Librarian"], ["kitchen", "Kitchen"], ["gate", "Gate"], ["moderator", "Moderator"]];

const card = "bg-white rounded-2xl border border-slate-200";
const initials = (name) => (name || "?").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
const classOf = (t) => (t?.classTeacherOf ? `${t.classTeacherOf.name} ${t.classTeacherOf.stream || ""}`.trim() : "");

export default function StaffTab() {
  const { user } = useAuth();
  const myId = String(user?._id || user?.id || "");

  const [staff, setStaff] = useState([]);
  const [coverage, setCoverage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const [viewId, setViewId] = useState(null);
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

  // librarian, kitchen and gate access share one handler
  const toggleAccess = async (s, role) => {
    const urls = {
      librarian: `/library/staff/${s.id}`,
      kitchen: `/kitchen/access/${s.id}`,
      gate: `/gate/access/${s.id}`,
    };
    const next = !s.extraRoles?.includes(role);
    try {
      await API.patch(urls[role], { [role]: next });
      toast.success(`${role[0].toUpperCase()}${role.slice(1)} access ${next ? "added" : "removed"}`);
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

  const viewing = staff.find((s) => s.id === viewId);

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
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Staff &amp; Roles</h2>
          <p className="text-sm text-slate-500">Tap a person to see their profile</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <ExportPreview
            title="Staff list"
            columns={["Name", "Role", "Title", "Staff ID", "Email", "Phone", "Status", "Subjects taught", "Class teacher of"]}
            rows={exportRows}
            disabled={loading}
          />
          <button onClick={openAdd} className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl">
            <i className="fa-solid fa-user-plus" />Add staff
          </button>
        </div>
      </div>

      {gaps > 0 && (
        <button onClick={() => setCoverageOpen(true)} className="w-full text-left bg-amber-50 border border-amber-200 text-amber-900 text-sm rounded-2xl px-4 py-3">
          <i className="fa-solid fa-triangle-exclamation mr-2" />
          <b>{gaps}</b> class subject{gaps === 1 ? " has" : "s have"} no teacher. <span className="font-semibold underline">View gaps</span>
        </button>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <Stat label="Total staff" value={counts.total} />
        <Stat label="Active" value={counts.active} tone="text-emerald-600" />
        <Stat label="Teachers" value={counts.teachers} />
        <Stat label="Moderators" value={counts.moderators} />
      </div>

      <div className={`${card} p-3 space-y-2`}>
        <div className="relative">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            placeholder="Search name, staff ID, email or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-base focus:outline-none focus:border-orange-500"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {ROLES.map(([key, label]) => <Chip key={key} on={roleFilter === key} onClick={() => setRoleFilter(key)}>{label}</Chip>)}
        </div>
      </div>

      {loading ? (
        <p className="py-10 text-center text-slate-500">Loading…</p>
      ) : !filtered.length ? (
        <p className="py-10 text-center text-slate-500">No staff match your filters.</p>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {filtered.map((s) => (
            <button key={s.id} onClick={() => setViewId(s.id)} className={`${card} p-4 flex items-center gap-3 text-left hover:border-orange-300`}>
              <div className="w-12 h-12 shrink-0 rounded-full bg-orange-100 text-orange-700 font-bold flex items-center justify-center">
                {initials(s.fullName)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-base font-bold truncate">
                  {s.fullName}{String(s.id) === myId && <span className="text-slate-500 font-normal"> (you)</span>}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  <span className={`px-2 py-0.5 text-xs font-semibold rounded-full capitalize ${ROLE_STYLES[s.role] || ROLE_STYLES.moderator}`}>
                    {s.role === "moderator" ? s.moderatorTitle || "Moderator" : s.role}
                  </span>
                  {!s.isActive && <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-red-50 text-red-600">Disabled</span>}
                  {s.role === "teacher" && !s.teacher?.assignmentCount && (
                    <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-50 text-amber-800">No subjects</span>
                  )}
                </div>
                {classOf(s.teacher) && <p className="text-sm text-slate-600 mt-1">Class teacher, {classOf(s.teacher)}</p>}
              </div>
              <i className="fa-solid fa-chevron-right text-slate-400" />
            </button>
          ))}
        </div>
      )}
      <p className="text-sm text-slate-500">Showing {filtered.length} of {staff.length}</p>

      {viewing && (
        <StaffProfileModal
          key={viewing.id}
          staff={viewing}
          isSelf={String(viewing.id) === myId}
          isAdmin={user?.role === "admin"}
          onClose={() => setViewId(null)}
          onEdit={() => openEdit(viewing)}
          onTeaching={() => setTeachingFor(viewing)}
          onReset={() => setResetFor(viewing)}
          onStatus={() => toggleStatus(viewing)}
          onAccess={(role) => toggleAccess(viewing, role)}
        />
      )}

      {formOpen && (
        <StaffFormModal staff={editing} isSelf={!!editing && String(editing.id) === myId} onClose={() => setFormOpen(false)} onSaved={refresh} />
      )}
      {teachingFor && <TeachingLoadModal staff={teachingFor} onClose={() => setTeachingFor(null)} onSaved={refresh} />}
      {resetFor && <ResetPasswordModal staff={resetFor} onClose={() => setResetFor(null)} />}
      {coverageOpen && <CoverageModal onClose={() => setCoverageOpen(false)} />}
    </div>
  );
}

function Stat({ label, value, tone = "" }) {
  return (
    <div className={`${card} p-3`}>
      <p className="text-sm text-slate-600">{label}</p>
      <p className={`text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}
