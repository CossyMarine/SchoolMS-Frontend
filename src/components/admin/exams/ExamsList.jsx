// src/components/admin/ExamsTab.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import ExamFormModal from "./ExamFormModal";
import ExamResultsModal from "./ExamResultsModal";

const card = "bg-white rounded-xl border border-slate-200";
const field =
  "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";

const STATUS = {
  open: ["Marks in progress", "bg-amber-50 text-amber-700"],
  draft: ["Draft", "bg-slate-100 text-slate-600"],
  approved: ["Approved", "bg-emerald-50 text-emerald-700"],
};

export default function ExamsTab() {
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [school, setSchool] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [termFilter, setTermFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewingId, setViewingId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [examsRes, classesRes, configRes] = await Promise.all([
        API.get("/exams"),
        API.get("/classes"),
        API.get("/school-config"),
      ]);
      setExams(examsRes.data.exams);
      setClasses(classesRes.data.classes);
      setSchool(configRes.data.school);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load exams");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const years = useMemo(() => [...new Set(exams.map((e) => e.academicYear))].sort().reverse(), [exams]);
  const terms = useMemo(
    () =>
      [...new Set(exams.filter((e) => yearFilter === "ALL" || e.academicYear === yearFilter).map((e) => e.term))].sort(),
    [exams, yearFilter]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exams.filter(
      (e) =>
        (yearFilter === "ALL" || e.academicYear === yearFilter) &&
        (termFilter === "ALL" || e.term === termFilter) &&
        (statusFilter === "ALL" || e.status === statusFilter) &&
        (!q || e.name.toLowerCase().includes(q) || e.classes.some((c) => c.name.toLowerCase().includes(q)))
    );
  }, [exams, search, yearFilter, termFilter, statusFilter]);

  const stats = useMemo(() => {
    const withMarks = visible.filter((e) => e.stats?.resultsCount > 0);
    const n = withMarks.reduce((a, e) => a + e.stats.resultsCount, 0);
    const weighted = (key) => (n ? withMarks.reduce((a, e) => a + e.stats[key] * e.stats.resultsCount, 0) / n : null);
    return {
      total: visible.length,
      awaiting: visible.filter((e) => e.status !== "approved").length,
      mean: weighted("mean"),
      pass: weighted("passRate"),
    };
  }, [visible]);

  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (exam) => { setEditing(exam); setFormOpen(true); };

  const approve = async (exam) => {
    if (!confirm(`Approve "${exam.name}"?\n\nMarks will be locked and class positions calculated. This can't be undone.`)) {
      return false;
    }
    try {
      await API.post(`/exams/${exam._id}/approve`, {}, { timeout: 60000 });
      toast.success("Exam approved — results are now locked");
      load();
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to approve exam");
      return false;
    }
  };

  const remove = async (exam) => {
    if (!confirm(`Delete "${exam.name}"? This can't be undone.`)) return;
    try {
      await API.delete(`/exams/${exam._id}`);
      toast.success("Exam deleted");
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete exam");
    }
  };

  const noYears = school && (school.academicYears || []).length === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Exams &amp; Results</h2>
          <p className="text-xs text-slate-500">Set up assessments, track marks entry and approve results</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-4 py-2 rounded-lg"
        >
          <i className="fa-solid fa-file-circle-plus" />Create exam
        </button>
      </div>

      {noYears && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg px-4 py-3">
          <i className="fa-solid fa-triangle-exclamation mr-1.5" />
          No academic year is set up yet. Add one under <b>Settings → Academic calendar</b> before creating exams.
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Exams" value={stats.total} />
        <Kpi label="Awaiting approval" value={stats.awaiting} tone="text-amber-600" />
        <Kpi label="Mean score" value={stats.mean === null ? "—" : `${stats.mean.toFixed(1)}%`} tone="text-orange-600" />
        <Kpi label="Pass rate (≥50%)" value={stats.pass === null ? "—" : `${Math.round(stats.pass)}%`} tone="text-emerald-600" />
      </div>

      {/* filters */}
      <div className={`${card} p-3 flex flex-wrap gap-2 items-center`}>
        <div className="relative flex-1 min-w-[200px]">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
          <input
            type="text"
            placeholder="Search exam or class..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${field} w-full pl-9`}
          />
        </div>
        <select value={yearFilter} onChange={(e) => { setYearFilter(e.target.value); setTermFilter("ALL"); }} className={field}>
          <option value="ALL">All years</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={termFilter} onChange={(e) => setTermFilter(e.target.value)} className={field}>
          <option value="ALL">All terms</option>
          {terms.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={field}>
          <option value="ALL">All statuses</option>
          <option value="open">Marks in progress</option>
          <option value="approved">Approved</option>
        </select>
      </div>

      {/* table */}
      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Exam</th>
                <th className="px-5 py-3">Classes</th>
                <th className="px-5 py-3">Term</th>
                <th className="px-5 py-3">Marks entered</th>
                <th className="px-5 py-3">Mean</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-400">Loading…</td></tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 text-sm">
                    <i className="fa-solid fa-file-circle-xmark text-2xl text-slate-300 mb-2 block" />
                    No exams found.
                  </td>
                </tr>
              ) : (
                visible.map((e) => {
                  const [label, cls] = STATUS[e.status] || STATUS.draft;
                  const count = e.stats?.resultsCount || 0;
                  const approved = e.status === "approved";
                  return (
                    <tr key={e._id} className="hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-semibold">{e.name}</p>
                        <p className="text-[10px] text-slate-400">
                          {e.components.map((c) => `${c.name} ${c.weight}%`).join(" · ")}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-1 max-w-[220px]">
                          {e.classes.slice(0, 3).map((c) => (
                            <span key={c._id} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">{c.name}</span>
                          ))}
                          {e.classes.length > 3 && (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-semibold">+{e.classes.length - 3}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">{e.academicYear} · {e.term}</td>
                      <td className="px-5 py-3">{count}</td>
                      <td className="px-5 py-3 font-semibold">
                        {e.stats?.mean === null || e.stats?.mean === undefined ? <span className="text-slate-400 font-normal">—</span> : `${e.stats.mean}%`}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${cls}`}>{label}</span>
                      </td>
                      <td className="px-5 py-3 text-right space-x-3 whitespace-nowrap">
                        <button onClick={() => setViewingId(e._id)} title="View results" className="text-slate-400 hover:text-orange-600">
                          <i className="fa-solid fa-chart-column" />
                        </button>
                        {!approved && (
                          <>
                            <button onClick={() => openEdit(e)} title="Edit exam" className="text-slate-400 hover:text-orange-600">
                              <i className="fa-solid fa-pen-to-square" />
                            </button>
                            {count > 0 && (
                              <button onClick={() => approve(e)} title="Approve & lock" className="text-slate-400 hover:text-emerald-600">
                                <i className="fa-solid fa-circle-check" />
                              </button>
                            )}
                            {count === 0 && (
                              <button onClick={() => remove(e)} title="Delete exam" className="text-slate-400 hover:text-red-600">
                                <i className="fa-solid fa-trash" />
                              </button>
                            )}
                          </>
                        )}
                        {approved && <i className="fa-solid fa-lock text-slate-300" title="Locked" />}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-slate-200 text-xs text-slate-500">
          {visible.length === 0 ? "No entries" : `Showing ${visible.length} of ${exams.length} exam${exams.length === 1 ? "" : "s"}`}
        </div>
      </div>

      {formOpen && (
        <ExamFormModal
          exam={editing}
          classes={classes}
          school={school}
          onClose={() => setFormOpen(false)}
          onSaved={load}
        />
      )}

      {viewingId && (
        <ExamResultsModal
          examId={viewingId}
          onClose={() => setViewingId(null)}
          onApprove={async (exam) => {
            if (await approve(exam)) setViewingId(null);
          }}
        />
      )}
    </div>
  );
}

function Kpi({ label, value, tone = "" }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-[11px] font-semibold text-slate-500 uppercase">{label}</p>
      <h3 className={`text-2xl font-bold mt-1 ${tone}`}>{value}</h3>
    </div>
  );
}
