// src/components/admin/StudentsTable.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import StudentFormModal from "./student/StudentFormWithSponsor";
import StudentProfileModal from "./student/StudentProfileModal";
import StudentImportModal from "./student/StudentImportModal";
import StudentExportModal from "./student/StudentExportModal";
import AdmissionSettingsModal from "./AdmissionSettingsModal";

const PAGE_SIZE = 10;
const card = "bg-white rounded-xl border border-slate-200";
const field =
  "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";

const STATUS_STYLES = {
  active: "bg-emerald-50 text-emerald-700",
  suspended: "bg-red-50 text-red-600",
  transferred: "bg-slate-100 text-slate-600",
  graduated: "bg-blue-50 text-blue-600",
  archived: "bg-slate-100 text-slate-500",
};

const kes = (n) => `KES ${Math.round(n || 0).toLocaleString()}`;

export default function StudentsTable({ focusStudentId, onFocusHandled, onOpenFees }) {
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState(null);
  const [classes, setClasses] = useState([]);
  const [schoolConfig, setSchoolConfig] = useState(null);

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("active"); // active | suspended | transferred | graduated | archived | all
  const [feeFilter, setFeeFilter] = useState("ALL"); // ALL | owing | cleared
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [profileId, setProfileId] = useState(null);

  const requestRef = useRef(0);

  const loadStudents = useCallback(async () => {
    const mine = ++requestRef.current; // ignore out-of-order responses
    setLoading(true);
    try {
      const res = await API.get("/students", {
        params: {
          search: search.trim() || undefined,
          classId: classFilter !== "ALL" ? classFilter : undefined,
          status: statusFilter,
        },
      });
      if (mine !== requestRef.current) return;
      setStudents(res.data.students);
      setTotal(res.data.total ?? res.data.students.length);
    } catch (err) {
      if (mine === requestRef.current) toast.error(err.response?.data?.message || "Failed to load students");
    } finally {
      if (mine === requestRef.current) setLoading(false);
    }
  }, [search, classFilter, statusFilter]);

  const loadStats = useCallback(() => {
    API.get("/students/stats")
      .then((res) => setStats(res.data))
      .catch(() => {});
  }, []);

  const refresh = () => {
    loadStudents();
    loadStats();
  };

  useEffect(() => {
    Promise.all([API.get("/classes"), API.get("/school-config")])
      .then(([classesRes, configRes]) => {
        setClasses(classesRes.data.classes);
        setSchoolConfig(configRes.data.school);
      })
      .catch((err) => toast.error(err.response?.data?.message || "Failed to load school configuration"));
    loadStats();
  }, [loadStats]);

  // debounce search; filters reload straight away (same effect, 300ms)
  useEffect(() => {
    setPage(1);
    const t = setTimeout(loadStudents, 300);
    return () => clearTimeout(t);
  }, [loadStudents]);

  // deep link from the Overview (search result, top performers, watchlist)
  useEffect(() => {
    if (focusStudentId) {
      setProfileId(focusStudentId);
      onFocusHandled?.();
    }
  }, [focusStudentId, onFocusHandled]);

  const openAdd = () => { setEditingStudent(null); setFormOpen(true); };
  const openEdit = (student) => { setEditingStudent(student); setFormOpen(true); };

  const changeStatus = async (student, status, label) => {
    if (!confirm(`${label} ${student.firstName} ${student.lastName}?`)) return;
    try {
      await API.patch(`/students/${student._id}/archive`, { status });
      toast.success("Student status updated");
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update status");
    }
  };

  const visible = useMemo(
    () =>
      students.filter((s) => {
        if (feeFilter === "owing") return s.fees?.balance > 0;
        if (feeFilter === "cleared") return s.fees?.hasInvoice && s.fees.balance === 0;
        return true;
      }),
    [students, feeFilter]
  );

  const showDorm = (schoolConfig?.admissionSettings?.dormMode || "none") !== "none";
  const colCount = showDorm ? 8 : 7;

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = visible.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const from = visible.length ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(safePage * PAGE_SIZE, visible.length);

  const pickKpi = (status, fee) => { setStatusFilter(status); setFeeFilter(fee); };

  return (
    <div className="space-y-5">
      {/* heading + actions */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Students</h2>
          <p className="text-xs text-slate-500">Admissions, profiles, fees and academic records</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            onClick={() => setSettingsOpen(true)}
            title="Admissions settings"
            className="w-9 h-9 flex items-center justify-center bg-white border border-slate-300 hover:bg-slate-50 text-slate-600 rounded-lg"
          >
            <i className="fa-solid fa-sliders" />
          </button>
          <button
            onClick={() => window.print()}
            className="hidden sm:flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg"
          >
            <i className="fa-solid fa-print text-orange-500" />Print
          </button>
          <button
            onClick={() => setImportOpen(true)}
            className="flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg"
          >
            <i className="fa-solid fa-file-import text-orange-500" />Import
          </button>
          <button
            onClick={() => setExportOpen(true)}
            className="flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg"
          >
            <i className="fa-solid fa-file-export text-orange-500" />Export
          </button>
          <button
            onClick={openAdd}
            className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-4 py-2 rounded-lg"
          >
            <i className="fa-solid fa-user-plus" />Admit student
          </button>
        </div>
      </div>

      {/* KPIs — click to filter */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <Kpi
          label="Active students"
          value={stats?.active ?? "—"}
          hint={stats?.academicYear ? `${stats.academicYear} academic year` : undefined}
          active={statusFilter === "active" && feeFilter === "ALL"}
          onClick={() => pickKpi("active", "ALL")}
        />
        <Kpi
          label="Owing fees"
          value={stats?.owing ?? "—"}
          tone="text-red-600"
          hint={stats ? `${kes(stats.arrears)} outstanding` : undefined}
          active={statusFilter === "active" && feeFilter === "owing"}
          onClick={() => pickKpi("active", "owing")}
        />
        <Kpi
          label="Fees cleared"
          value={stats?.cleared ?? "—"}
          tone="text-emerald-600"
          hint={stats?.noInvoice ? `${stats.noInvoice} not yet invoiced` : undefined}
          active={statusFilter === "active" && feeFilter === "cleared"}
          onClick={() => pickKpi("active", "cleared")}
        />
        <Kpi
          label="Suspended"
          value={stats?.suspended ?? "—"}
          active={statusFilter === "suspended"}
          onClick={() => pickKpi("suspended", "ALL")}
        />
      </div>

      {/* filters */}
      <div className={`${card} p-3 flex flex-wrap gap-2 items-center print:hidden`}>
        <div className="relative flex-1 min-w-[200px]">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
          <input
            type="text"
            placeholder="Search name, admission no. or guardian..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${field} w-full pl-9`}
          />
        </div>
        <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={field}>
          <option value="ALL">All classes</option>
          {classes.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={field}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="transferred">Transferred</option>
          <option value="graduated">Graduated</option>
          <option value="archived">Archived</option>
        </select>
        <select value={feeFilter} onChange={(e) => setFeeFilter(e.target.value)} className={field}>
          <option value="ALL">All fee statuses</option>
          <option value="owing">Owing fees</option>
          <option value="cleared">Fees cleared</option>
        </select>
      </div>

      {/* table */}
      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Adm no.</th>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Class</th>
                {showDorm && <th className="px-5 py-3">Dorm</th>}
                <th className="px-5 py-3">Guardian</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Fee balance</th>
                <th className="px-5 py-3 text-right print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={colCount} className="px-5 py-10 text-center text-slate-400">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={colCount} className="py-12 text-center text-slate-500 text-sm">
                    <i className="fa-solid fa-user-slash text-2xl text-slate-300 mb-2 block" />
                    No students match your filters.
                  </td>
                </tr>
              ) : (
                rows.map((s) => {
                  const primary = s.guardians?.find((g) => g.isPrimaryContact) || s.guardians?.[0];
                  const f = s.fees;
                  return (
                    <tr key={s._id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-mono font-semibold">{s.admissionNumber}</td>
                      <td className="px-5 py-3">
                        <button onClick={() => setProfileId(s._id)} className="flex items-center gap-3 text-left">
                          <div className="w-8 h-8 shrink-0 rounded-full bg-orange-100 text-orange-600 font-bold flex items-center justify-center text-[11px]">
                            {(s.firstName?.[0] || "") + (s.lastName?.[0] || "")}
                          </div>
                          <div>
                            <p className="font-semibold hover:text-orange-600">{s.firstName} {s.lastName}</p>
                            {s.displayRole && (
                              <p className="text-[10px] text-orange-600 font-semibold">{s.displayRole}</p>
                            )}
                          </div>
                        </button>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        {s.class?.name}{s.stream ? ` ${s.stream}` : ""}
                      </td>
                      {showDorm && <td className="px-5 py-3 text-slate-600">{s.dorm?.name || "—"}</td>}
                      <td className="px-5 py-3">
                        {primary ? (
                          <>
                            <p className="font-medium">{primary.name}</p>
                            <p className="text-[10px] text-slate-400">{primary.phone}</p>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize ${STATUS_STYLES[s.status] || "bg-slate-100 text-slate-600"}`}>
                          {s.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        {!f?.hasInvoice ? (
                          <span className="text-slate-400">No invoice</span>
                        ) : f.balance > 0 ? (
                          <span className="font-semibold text-red-600">{kes(f.balance)}</span>
                        ) : (
                          <span className="font-semibold text-emerald-600">Cleared</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right space-x-3 whitespace-nowrap print:hidden">
                        <button onClick={() => setProfileId(s._id)} title="View profile" className="text-slate-400 hover:text-orange-600">
                          <i className="fa-solid fa-eye" />
                        </button>
                        <button onClick={() => openEdit(s)} title="Edit student" className="text-slate-400 hover:text-orange-600">
                          <i className="fa-solid fa-pen-to-square" />
                        </button>
                        {s.status === "active" ? (
                          <button onClick={() => changeStatus(s, "suspended", "Suspend")} title="Suspend" className="text-slate-400 hover:text-red-600">
                            <i className="fa-solid fa-ban" />
                          </button>
                        ) : (
                          <button onClick={() => changeStatus(s, "active", "Reactivate")} title="Reactivate" className="text-slate-400 hover:text-emerald-600">
                            <i className="fa-solid fa-rotate-left" />
                          </button>
                        )}
                        {s.status !== "archived" && (
                          <button onClick={() => changeStatus(s, "archived", "Archive")} title="Archive" className="text-slate-400 hover:text-slate-700">
                            <i className="fa-solid fa-box-archive" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 print:hidden">
          <span>
            {visible.length === 0 ? "No entries" : `Showing ${from}–${to} of ${visible.length}`}
            {total > students.length && ` (first ${students.length} of ${total} — narrow your search to see the rest)`}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage(safePage - 1)}
              disabled={safePage <= 1}
              className="px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setPage(safePage + 1)}
              disabled={safePage >= pageCount}
              className="px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {formOpen && (
        <StudentFormModal
          student={editingStudent}
          classes={classes}
          schoolConfig={schoolConfig}
          onClose={() => setFormOpen(false)}
          onSaved={refresh}
        />
      )}

      {profileId && (
        <StudentProfileModal
          studentId={profileId}
          onClose={() => setProfileId(null)}
          onEdit={(student) => { setProfileId(null); openEdit(student); }}
          onOpenFees={() => { setProfileId(null); onOpenFees?.(profileId); }}
        />
      )}

      {importOpen && (
        <StudentImportModal classes={classes} onClose={() => setImportOpen(false)} onImported={refresh} />
      )}

      {exportOpen && (
        <StudentExportModal
          filters={{
            search: search.trim(),
            classId: classFilter !== "ALL" ? classFilter : "",
            status: statusFilter,
            fee: feeFilter !== "ALL" ? feeFilter : "",
          }}
          sample={visible.slice(0, 3)}
          matching={feeFilter === "ALL" ? total : visible.length}
          onClose={() => setExportOpen(false)}
        />
      )}

      {settingsOpen && (
        <AdmissionSettingsModal
          onClose={() => {
            setSettingsOpen(false);
            // dorm / gender mode may have changed — reload the config the form reads
            API.get("/school-config").then((res) => setSchoolConfig(res.data.school)).catch(() => {});
          }}
        />
      )}
    </div>
  );
}

function Kpi({ label, value, hint, tone = "", active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`bg-white rounded-xl border p-4 text-left transition hover:border-orange-300 ${
        active ? "border-orange-400 ring-2 ring-orange-200" : "border-slate-200"
      }`}
    >
      <p className="text-[11px] font-semibold text-slate-500 uppercase">{label}</p>
      <h3 className={`text-2xl font-bold mt-1 ${tone}`}>{value}</h3>
      {hint && <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>}
    </button>
  );
}
