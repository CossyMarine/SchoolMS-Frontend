// src/components/admin/StudentsTable.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import StudentFormModal from "./student/StudentFormWithSponsor";
import StudentProfileModal from "./student/StudentProfileModal";
import StudentImportModal from "./student/StudentImportModal";
import StudentExportModal from "./student/StudentExportModal";
import AdmissionSettingsModal from "./AdmissionSettingsModal";
import DormsModal from "./DormsModal";

const PAGE_SIZE = 25;
const box = "bg-white border border-slate-200 rounded-lg";
const field = "px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-orange-500";
const tool = "flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg";

const STATUS_STYLES = {
  active: "text-emerald-700",
  suspended: "text-red-600",
  transferred: "text-slate-500",
  graduated: "text-blue-600",
  archived: "text-slate-400",
};

const kes = (n) => `KES ${Math.round(n || 0).toLocaleString()}`;
const isBoarder = (s) => (s.boardingStatus ? s.boardingStatus === "boarder" : !!s.dorm);
const hasGuardian = (s) => s.guardians?.some((g) => g.name || g.phone);

const SORTS = {
  name: (s) => `${s.firstName} ${s.lastName}`.toLowerCase(),
  adm: (s) => s.admissionNumber,
  class: (s) => `${s.class?.name || ""} ${s.stream || ""}`,
  balance: (s) => s.fees?.balance || 0,
};

export default function StudentsTable({ focusStudentId, onFocusHandled, onOpenFees }) {
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState(null);
  const [counts, setCounts] = useState(null);
  const [classes, setClasses] = useState([]);
  const [schoolConfig, setSchoolConfig] = useState(null);

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("active");
  const [feeFilter, setFeeFilter] = useState("ALL");
  const [chip, setChip] = useState(""); // gender, boarding or guardian group
  const [groupIds, setGroupIds] = useState(null);
  const [sort, setSort] = useState({ key: "name", dir: 1 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [modal, setModal] = useState(null); // settings | import | export | dorms
  const [profileId, setProfileId] = useState(null);

  const requestRef = useRef(0);
  const guardianGroup = ["both", "motherOnly", "fatherOnly", "other", "none"].includes(chip) ? chip : "";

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

  const refresh = () => {
    loadStudents();
    setVersion((v) => v + 1);
  };

  const loadConfig = () =>
    API.get("/school-config").then((res) => setSchoolConfig(res.data.school)).catch(() => {});

  useEffect(() => {
    API.get("/classes")
      .then((res) => setClasses(res.data.classes))
      .catch(() => toast.error("Failed to load classes"));
    loadConfig();
  }, []);

  useEffect(() => {
    API.get("/students/stats").then((res) => setStats(res.data)).catch(() => {});
  }, [version]);

  useEffect(() => {
    let alive = true;
    setGroupIds(null);
    API.get("/students/guardians/summary", { params: { group: guardianGroup || undefined } })
      .then((res) => {
        if (!alive) return;
        setCounts(res.data.counts);
        setGroupIds(new Set(res.data.ids));
      })
      .catch(() => alive && guardianGroup && toast.error("Failed to load guardian filter"));
    return () => { alive = false; };
  }, [guardianGroup, version]);

  useEffect(() => {
    const t = setTimeout(loadStudents, 300);
    return () => clearTimeout(t);
  }, [loadStudents]);

  useEffect(() => setPage(1), [search, classFilter, statusFilter, feeFilter, chip]);

  // deep link from the Overview
  useEffect(() => {
    if (focusStudentId) {
      setProfileId(focusStudentId);
      onFocusHandled?.();
    }
  }, [focusStudentId, onFocusHandled]);

  const openAdd = () => { setEditingStudent(null); setFormOpen(true); };
  const openEdit = (student) => { setEditingStudent(student); setFormOpen(true); };

  // used by the profile modal
  const changeStatus = async (student, action) => {
    const name = `${student.firstName} ${student.lastName}`;
    let request;
    if (action === "suspend") {
      const reason = window.prompt(`Why is ${name} being suspended?`)?.trim();
      if (!reason) return;
      const startDate = new Date().toISOString().slice(0, 10);
      request = () => API.post(`/students/${student._id}/suspend`, { reason, startDate });
    } else {
      if (!window.confirm(`${action === "archive" ? "Archive" : "Reactivate"} ${name}?`)) return;
      request =
        action === "activate" && student.status === "suspended"
          ? () => API.post(`/students/${student._id}/reinstate`)
          : () => API.patch(`/students/${student._id}/archive`, { status: action === "archive" ? "archived" : "active" });
    }
    try {
      await request();
      toast.success("Student status updated");
      setProfileId(null);
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update status");
    }
  };

  const visible = useMemo(() => {
    const list = students.filter((s) => {
      if (feeFilter === "owing" && !(s.fees?.balance > 0)) return false;
      if (feeFilter === "cleared" && !(s.fees?.hasInvoice && s.fees.balance === 0)) return false;
      if (!chip) return true;
      if (!["active", "suspended"].includes(s.status)) return false;
      if (chip === "male" || chip === "female") return s.gender === chip;
      if (chip === "boarders") return isBoarder(s);
      if (chip === "day") return !isBoarder(s);
      return groupIds?.has(s._id);
    });
    const get = SORTS[sort.key];
    return list.sort((a, b) =>
      sort.key === "balance"
        ? (get(a) - get(b)) * sort.dir
        : get(a).localeCompare(get(b), undefined, { numeric: true }) * sort.dir
    );
  }, [students, feeFilter, chip, groupIds, sort]);

  const showDorm = (schoolConfig?.admissionSettings?.dormMode || "none") !== "none";
  const colCount = showDorm ? 7 : 6;
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = visible.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const from = visible.length ? (safePage - 1) * PAGE_SIZE + 1 : 0;

  const pickKpi = (status, fee) => { setStatusFilter(status); setFeeFilter(fee); setChip(""); };
  const pickChip = (key) => {
    setChip(chip === key ? "" : key);
    setStatusFilter(chip === key ? "active" : "all");
  };

  const exportGuardians = async () => {
    try {
      const res = await API.get("/students/guardians/export", {
        params: { status: statusFilter, classId: classFilter !== "ALL" ? classFilter : undefined },
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = "guardians.xlsx";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Guardian export failed");
    }
  };

  const th = (label, key, extra = "") => (
    <th className={`px-4 py-2.5 font-semibold ${extra}`}>
      {key ? (
        <button
          className="uppercase font-semibold"
          onClick={() => setSort({ key, dir: sort.key === key ? -sort.dir : 1 })}
        >
          {label}{sort.key === key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
        </button>
      ) : label}
    </th>
  );

  const chips = [
    ["male", "Boys", counts?.boys],
    ["female", "Girls", counts?.girls],
    ...(showDorm ? [["boarders", "Boarders", counts?.boarders], ["day", "Day", counts?.day]] : []),
    ["both", "Both parents", counts?.both],
    ["motherOnly", "Mother only", counts?.motherOnly],
    ["fatherOnly", "Father only", counts?.fatherOnly],
    ["other", "Other guardian", counts?.other],
    ["none", "No guardian", counts?.none],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Students</h2>
          <p className="text-xs text-slate-500">
            {counts?.total ?? "—"} on roll{stats?.academicYear ? ` · ${stats.academicYear}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button onClick={() => setModal("settings")} title="Admission settings" className={tool}>
            <i className="fa-solid fa-sliders" />
          </button>
          <button onClick={() => window.print()} className={`${tool} hidden sm:flex`}>Print</button>
          <button onClick={() => setModal("import")} className={tool}>Import</button>
          <button onClick={() => setModal("export")} className={tool}>Export</button>
          <button onClick={exportGuardians} className={tool}>Guardians</button>
          {showDorm && (
            <button onClick={() => setModal("dorms")} className={tool}>
              <i className="fa-solid fa-bed text-orange-500" />Dorms
            </button>
          )}
          <button onClick={openAdd} className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-4 py-2 rounded-lg">
            Admit student
          </button>
        </div>
      </div>

      <div className={`${box} grid grid-cols-2 lg:grid-cols-4 divide-x divide-slate-200 print:hidden`}>
        <Kpi label="Active" value={stats?.active} active={!chip && statusFilter === "active" && feeFilter === "ALL"} onClick={() => pickKpi("active", "ALL")} />
        <Kpi label="Owing fees" value={stats?.owing} hint={stats && kes(stats.arrears)} tone="text-red-600" active={!chip && feeFilter === "owing"} onClick={() => pickKpi("active", "owing")} />
        <Kpi label="Fees cleared" value={stats?.cleared} tone="text-emerald-600" active={!chip && feeFilter === "cleared"} onClick={() => pickKpi("active", "cleared")} />
        <Kpi label="Suspended" value={stats?.suspended} active={!chip && statusFilter === "suspended"} onClick={() => pickKpi("suspended", "ALL")} />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 print:hidden">
        {chips.map(([key, label, n]) => (
          <button
            key={key}
            onClick={() => pickChip(key)}
            className={`whitespace-nowrap text-xs px-3 py-1.5 rounded-full border ${
              chip === key ? "bg-slate-900 border-slate-900 text-white"
              : key === "none" && n > 0 ? "border-red-300 text-red-600 bg-red-50"
              : "border-slate-300 bg-white text-slate-600"
            }`}
          >
            {label} <b>{n ?? "—"}</b>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 print:hidden">
        <input
          type="search"
          placeholder="Search name, admission no. or guardian"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${field} flex-1 min-w-[200px]`}
        />
        <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={field}>
          <option value="ALL">All classes</option>
          {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={field}>
          <option value="all">All statuses</option>
          {Object.keys(STATUS_STYLES).map((k) => (
            <option key={k} value={k}>{k[0].toUpperCase() + k.slice(1)}</option>
          ))}
        </select>
        <select value={feeFilter} onChange={(e) => setFeeFilter(e.target.value)} className={field}>
          <option value="ALL">All fee statuses</option>
          <option value="owing">Owing fees</option>
          <option value="cleared">Fees cleared</option>
        </select>
      </div>

      <div className={`${box} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
              <tr>
                {th("Student", "name")}
                {th("Adm no.", "adm", "hidden sm:table-cell")}
                {th("Class", "class")}
                {showDorm && th("Boarding", null, "hidden md:table-cell")}
                {th("Guardian", null, "hidden md:table-cell")}
                {th("Balance", "balance", "text-right")}
                {th("Status", null, "hidden sm:table-cell")}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading || (guardianGroup && !groupIds) ? (
                <tr><td colSpan={colCount} className="py-10 text-center text-slate-400">Loading…</td></tr>
              ) : !rows.length ? (
                <tr><td colSpan={colCount} className="py-10 text-center text-slate-500">No students match your filters.</td></tr>
              ) : (
                rows.map((s) => {
                  const g = s.guardians?.find((x) => x.isPrimaryContact) || s.guardians?.[0];
                  const f = s.fees;
                  return (
                    <tr
                      key={s._id}
                      tabIndex={0}
                      onClick={() => setProfileId(s._id)}
                      onKeyDown={(e) => e.key === "Enter" && setProfileId(s._id)}
                      className="cursor-pointer hover:bg-orange-50/50 focus:bg-orange-50 focus:outline-none"
                    >
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-slate-900">{s.firstName} {s.lastName}</p>
                        <p className="text-[10px] text-slate-500">
                          <span className="sm:hidden">{s.admissionNumber} </span>
                          <span className="text-orange-600">{s.displayRole}</span>
                          {!hasGuardian(s) && <span className="text-red-600 font-semibold md:hidden"> No guardian</span>}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-600 hidden sm:table-cell">{s.admissionNumber}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">{s.class?.name} {s.stream}</td>
                      {showDorm && (
                        <td className="px-4 py-2.5 hidden md:table-cell">
                          {isBoarder(s)
                            ? s.dorm?.name || <span className="text-red-600">No bed</span>
                            : <span className="text-slate-400">Day</span>}
                        </td>
                      )}
                      <td className="px-4 py-2.5 hidden md:table-cell">
                        {hasGuardian(s) ? (
                          <>
                            <p>{g.name} <span className="text-slate-400">· {g.relationship || "Guardian"}</span></p>
                            <p className="text-[10px] text-slate-500">{g.phone}</p>
                          </>
                        ) : (
                          <span className="text-red-600 font-semibold">
                            <i className="fa-solid fa-triangle-exclamation mr-1" />No guardian
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap tabular-nums">
                        {!f?.hasInvoice ? <span className="text-slate-400">—</span>
                          : f.balance > 0 ? <span className="font-semibold text-red-600">{kes(f.balance)}</span>
                          : <span className="text-emerald-600">Cleared</span>}
                      </td>
                      <td className={`px-4 py-2.5 capitalize hidden sm:table-cell ${STATUS_STYLES[s.status] || ""}`}>{s.status}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 print:hidden">
          <span>
            {visible.length ? `${from}–${Math.min(safePage * PAGE_SIZE, visible.length)} of ${visible.length}` : "No entries"}
            {total > students.length && ` (only the first ${students.length} of ${total} are loaded)`}
          </span>
          <div className="flex gap-2">
            <button onClick={() => setPage(safePage - 1)} disabled={safePage <= 1} className={`${tool} disabled:opacity-40`}>Previous</button>
            <button onClick={() => setPage(safePage + 1)} disabled={safePage >= pageCount} className={`${tool} disabled:opacity-40`}>Next</button>
          </div>
        </div>
      </div>

      {formOpen && (
        <StudentFormModal student={editingStudent} classes={classes} schoolConfig={schoolConfig} onClose={() => setFormOpen(false)} onSaved={refresh} />
      )}

      {profileId && (
        <StudentProfileModal
          studentId={profileId}
          onClose={() => setProfileId(null)}
          onEdit={(student) => { setProfileId(null); openEdit(student); }}
          onStatus={changeStatus}
          onOpenFees={() => { setProfileId(null); onOpenFees?.(profileId); }}
        />
      )}

      {modal === "import" && (
        <StudentImportModal classes={classes} onClose={() => setModal(null)} onImported={refresh} />
      )}

      {modal === "export" && (
        <StudentExportModal
          filters={{
            search: search.trim(),
            classId: classFilter !== "ALL" ? classFilter : "",
            status: statusFilter,
            fee: feeFilter !== "ALL" ? feeFilter : "",
          }}
          sample={visible.slice(0, 3)}
          matching={feeFilter === "ALL" ? total : visible.length}
          onClose={() => setModal(null)}
        />
      )}

      {modal === "settings" && (
        <AdmissionSettingsModal onClose={() => { setModal(null); loadConfig(); }} />
      )}

      {modal === "dorms" && (
        <DormsModal
          classes={classes}
          genderMode={schoolConfig?.admissionSettings?.genderMode}
          onClose={() => { setModal(null); refresh(); }}
        />
      )}
    </div>
  );
}

function Kpi({ label, value, hint, tone = "", active, onClick }) {
  return (
    <button type="button" onClick={onClick} className={`px-4 py-3 text-left border-b-2 ${active ? "border-b-orange-500" : "border-b-transparent"}`}>
      <p className="text-[10px] font-semibold text-slate-500 uppercase">{label}</p>
      <p className={`text-xl font-bold ${tone}`}>{value ?? "—"}</p>
      {hint && <p className="text-[10px] text-slate-500">{hint}</p>}
    </button>
  );
}
