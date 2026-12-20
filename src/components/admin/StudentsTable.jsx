// src/components/admin/StudentsTable.jsx
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import StudentFormModal from "./StudentFormModal";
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

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export default function StudentsTable() {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [schoolConfig, setSchoolConfig] = useState(null);

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("active");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadStudents = async () => {
    setLoading(true);
    try {
      const res = await API.get("/students", {
        params: {
          search: search || undefined,
          classId: classFilter !== "ALL" ? classFilter : undefined,
          status: statusFilter !== "ALL" ? statusFilter : undefined,
        },
      });
      setStudents(res.data.students);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load students");
    } finally {
      setLoading(false);
    }
  };

  const loadReferenceData = async () => {
    try {
      const [classesRes, configRes] = await Promise.all([
        API.get("/classes"),
        API.get("/school-config"),
      ]);
      setClasses(classesRes.data.classes);
      setSchoolConfig(configRes.data.school);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load school configuration");
    }
  };

  useEffect(() => { loadReferenceData(); }, []);

  useEffect(() => {
    setPage(1);
    const t = setTimeout(loadStudents, 300); // debounce search
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, classFilter, statusFilter]);

  const openAdd = () => { setEditingStudent(null); setFormOpen(true); };
  const openEdit = (student) => { setEditingStudent(student); setFormOpen(true); };

  const handleArchive = async (student, status) => {
    if (!confirm(`Mark ${student.firstName} ${student.lastName} as ${status}?`)) return;
    try {
      await API.patch(`/students/${student._id}/archive`, { status });
      toast.success("Student status updated");
      loadStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update status");
    }
  };

  const exportToCSV = () => {
    const header = "Admission No,Name,Class,Stream,Dorm,Gender,Role,Status\n";
    const body = students
      .map((s) =>
        [
          s.admissionNumber,
          `${s.firstName} ${s.lastName}`,
          s.class?.name,
          s.stream,
          s.dorm?.name,
          s.gender,
          s.displayRole,
          s.status,
        ].map(csvCell).join(",")
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Students_List.csv";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const stats = useMemo(
    () => ({
      total: students.length,
      male: students.filter((s) => s.gender === "male").length,
      female: students.filter((s) => s.gender === "female").length,
      withDorm: students.filter((s) => s.dorm).length,
    }),
    [students]
  );

  const pageCount = Math.max(1, Math.ceil(students.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = students.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const from = students.length ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const to = Math.min(safePage * PAGE_SIZE, students.length);

  return (
    <div className="space-y-5">
      {/* heading + actions */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Students</h2>
          <p className="text-xs text-slate-500">Admissions, profiles, and academic records</p>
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
            onClick={exportToCSV}
            className="flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg"
          >
            <i className="fa-solid fa-file-csv text-orange-500" />Export CSV
          </button>
          <button
            onClick={openAdd}
            className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-4 py-2 rounded-lg"
          >
            <i className="fa-solid fa-user-plus" />Admit student
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total (in view)" value={stats.total} />
        <StatCard label="Male" value={stats.male} />
        <StatCard label="Female" value={stats.female} />
        <StatCard label="In a dorm" value={stats.withDorm} />
      </div>

      {/* filters */}
      <div className={`${card} p-3 flex flex-wrap gap-2 items-center print:hidden`}>
        <div className="relative flex-1 min-w-[200px]">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
          <input
            type="text"
            placeholder="Search name or admission no..."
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
          <option value="ALL">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="transferred">Transferred</option>
          <option value="graduated">Graduated</option>
          <option value="archived">Archived</option>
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
                <th className="px-5 py-3">Dorm</th>
                <th className="px-5 py-3">Guardian</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-400">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 text-sm">
                    <i className="fa-solid fa-user-slash text-2xl text-slate-300 mb-2 block" />
                    No students match your filters.
                  </td>
                </tr>
              ) : (
                rows.map((s) => {
                  const primary = s.guardians?.find((g) => g.isPrimaryContact) || s.guardians?.[0];
                  return (
                    <tr key={s._id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-mono font-semibold">{s.admissionNumber}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 shrink-0 rounded-full bg-orange-100 text-orange-600 font-bold flex items-center justify-center text-[11px]">
                            {(s.firstName?.[0] || "") + (s.lastName?.[0] || "")}
                          </div>
                          <div>
                            <p className="font-semibold">{s.firstName} {s.lastName}</p>
                            {s.displayRole && (
                              <p className="text-[10px] text-orange-600 font-semibold">{s.displayRole}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        {s.class?.name}{s.stream ? ` ${s.stream}` : ""}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{s.dorm?.name || "—"}</td>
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
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize ${
                            STATUS_STYLES[s.status] || "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right space-x-3 whitespace-nowrap print:hidden">
                        <button onClick={() => openEdit(s)} title="Edit student" className="text-slate-400 hover:text-orange-600">
                          <i className="fa-solid fa-pen-to-square" />
                        </button>
                        {s.status === "active" ? (
                          <button onClick={() => handleArchive(s, "suspended")} title="Suspend" className="text-slate-400 hover:text-red-600">
                            <i className="fa-solid fa-ban" />
                          </button>
                        ) : (
                          <button onClick={() => handleArchive(s, "active")} title="Reactivate" className="text-slate-400 hover:text-emerald-600">
                            <i className="fa-solid fa-rotate-left" />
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

        <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 print:hidden">
          <span>
            {students.length === 0 ? "No entries" : `Showing ${from}–${to} of ${students.length}`}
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
          onSaved={loadStudents}
        />
      )}

      {settingsOpen && <AdmissionSettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-[11px] font-semibold text-slate-500 uppercase">{label}</p>
      <h3 className="text-2xl font-bold mt-1">{value}</h3>
    </div>
  );
}
