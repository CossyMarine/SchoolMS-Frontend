// src/components/admin/ClassesTab.jsx
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import ClassFormModal from "./classes/ClassFormModal";
import ClassTeachersModal from "./classes/ClassTeachersModal";
import RebalanceStreamsModal from "./classes/RebalanceStreamsModal";
import ClassRosterModal from "./classes/ClassRosterModal";
import PromotionModal from "./classes/PromotionModal";

const card = "bg-white rounded-xl border border-slate-200";
const field =
  "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";

const LEVEL_LABELS = { primary: "Primary", jss: "JSS", secondary: "Secondary" };
const LEVEL_STYLES = {
  primary: "bg-orange-50 text-orange-600",
  jss: "bg-blue-50 text-blue-600",
  secondary: "bg-slate-100 text-slate-600",
};

const idOf = (v) => String(v?._id || v || "");

export default function ClassesTab() {
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [performance, setPerformance] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("ALL");

  const [formModal, setFormModal] = useState(null); // null | "new" | classDoc
  const [teachersModalClass, setTeachersModalClass] = useState(null);
  const [rebalanceModalClass, setRebalanceModalClass] = useState(null);
  const [rosterModalClass, setRosterModalClass] = useState(null);
  const [showPromotion, setShowPromotion] = useState(false);

  const load = async () => {
    setLoading(true);
    const [classesRes, teachersRes, studentsRes, perfRes] = await Promise.allSettled([
      API.get("/classes"),
      API.get("/teachers"),
      API.get("/students", { params: { status: "active" } }),
      API.get("/exams/performance/summary"),
    ]);

    if (classesRes.status === "fulfilled") setClasses(classesRes.value.data.classes);
    else toast.error("Failed to load classes");

    // the rest are optional: a failure just leaves that part empty
    if (teachersRes.status === "fulfilled") setTeachers(teachersRes.value.data.teachers);
    if (studentsRes.status === "fulfilled") setStudents(studentsRes.value.data.students);
    if (perfRes.status === "fulfilled") setPerformance(perfRes.value.data.summary || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const teacherFor = (classId, stream) =>
    teachers.find(
      (t) =>
        idOf(t.classTeacherOf?.class) === String(classId) &&
        (t.classTeacherOf?.stream || "") === (stream || "")
    );

  const countFor = (classId, stream) =>
    students.filter(
      (s) => idOf(s.class) === String(classId) && (s.stream || "") === (stream || "")
    ).length;

  const performanceFor = (classId) => performance.find((p) => p.classId === classId);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return classes.filter((c) => {
      if (levelFilter !== "ALL" && c.level !== levelFilter) return false;
      if (!q) return true;
      const streamList = c.streams.length ? c.streams : [{ name: "" }];
      const teacherNames = streamList
        .map((s) => teacherFor(c._id, s.name)?.user?.fullName || "")
        .join(" ");
      return (
        c.name.toLowerCase().includes(q) ||
        (c.room || "").toLowerCase().includes(q) ||
        c.streams.some((s) => s.name.toLowerCase().includes(q)) ||
        teacherNames.toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes, teachers, search, levelFilter]);

  const stats = useMemo(() => {
    let totalStreams = 0, seats = 0, filled = 0, unassigned = 0;
    classes.forEach((c) => {
      const streamList = c.streams.length ? c.streams : [{ name: "", capacity: c.capacity }];
      streamList.forEach((s) => {
        totalStreams += 1;
        seats += s.capacity || 0;
        filled += countFor(c._id, s.name);
        if (!teacherFor(c._id, s.name)) unassigned += 1;
      });
    });
    return { totalClasses: classes.length, totalStreams, seats, filled, unassigned };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes, teachers, students]);

  const handleDelete = async (id) => {
    if (!confirm("Delete this class? This can't be undone.")) return;
    try {
      await API.delete(`/classes/${id}`);
      toast.success("Class deleted");
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete class");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Classes &amp; Streams</h2>
          <p className="text-xs text-slate-500">Capacity, class teachers and year rollover</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            onClick={() => window.print()}
            className="hidden sm:flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg"
          >
            <i className="fa-solid fa-print text-orange-500" />Print
          </button>
          <button
            onClick={() => setShowPromotion(true)}
            className="flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg"
          >
            <i className="fa-solid fa-arrow-up-right-dots text-orange-500" />Year rollover
          </button>
          <button
            onClick={() => setFormModal("new")}
            className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-4 py-2 rounded-lg"
          >
            <i className="fa-solid fa-plus" />New class
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Classes" value={stats.totalClasses} />
        <StatCard label="Streams" value={stats.totalStreams} />
        <StatCard
          label="Seats filled"
          value={stats.filled}
          hint={stats.seats ? `of ${stats.seats} capacity` : "No capacity set"}
        />
        <StatCard label="No class teacher" value={stats.unassigned} tone="text-red-600" />
      </div>

      <div className={`${card} p-3 flex flex-wrap gap-2 items-center print:hidden`}>
        <div className="relative flex-1 min-w-[200px]">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search class, stream, teacher or room..."
            className={`${field} w-full pl-9`}
          />
        </div>
        <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} className={field}>
          <option value="ALL">All levels</option>
          <option value="primary">Primary</option>
          <option value="jss">Junior Secondary (JSS)</option>
          <option value="secondary">Secondary</option>
        </select>
      </div>

      {loading ? (
        <div className={`${card} py-16 text-center text-xs text-slate-400`}>Loading classes…</div>
      ) : filtered.length === 0 ? (
        <div className={`${card} py-12 text-center text-slate-500 text-sm`}>
          <i className="fa-solid fa-chalkboard text-2xl text-slate-300 mb-2 block" />
          No classes match your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <ClassCard
              key={c._id}
              classDoc={c}
              teacherFor={teacherFor}
              countFor={countFor}
              performance={performanceFor(c._id)}
              onEdit={() => setFormModal(c)}
              onDelete={() => handleDelete(c._id)}
              onManageTeachers={() => setTeachersModalClass(c)}
              onRebalance={() => setRebalanceModalClass(c)}
              onRoster={() => setRosterModalClass(c)}
            />
          ))}
        </div>
      )}

      {formModal && (
        <ClassFormModal
          classDoc={formModal === "new" ? null : formModal}
          allClasses={classes}
          onClose={() => setFormModal(null)}
          onSaved={() => { setFormModal(null); load(); }}
        />
      )}
      {teachersModalClass && (
        <ClassTeachersModal
          classDoc={teachersModalClass}
          teachers={teachers}
          onClose={() => setTeachersModalClass(null)}
          onSaved={load}
        />
      )}
      {rebalanceModalClass && (
        <RebalanceStreamsModal
          classDoc={rebalanceModalClass}
          onClose={() => setRebalanceModalClass(null)}
          onSaved={() => { setRebalanceModalClass(null); load(); }}
        />
      )}
      {rosterModalClass && (
        <ClassRosterModal classDoc={rosterModalClass} onClose={() => setRosterModalClass(null)} />
      )}
      {showPromotion && (
        <PromotionModal
          onClose={() => setShowPromotion(false)}
          onDone={() => { setShowPromotion(false); load(); }}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, hint, tone = "" }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-[11px] font-semibold text-slate-500 uppercase">{label}</p>
      <h3 className={`text-2xl font-bold mt-1 ${tone}`}>{value}</h3>
      {hint && <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>}
    </div>
  );
}

function ClassCard({
  classDoc: c, teacherFor, countFor, performance,
  onEdit, onDelete, onManageTeachers, onRebalance, onRoster,
}) {
  const streamList = c.streams.length ? c.streams : [{ name: "", capacity: c.capacity }];
  const totalEnrolled = streamList.reduce((sum, s) => sum + countFor(c._id, s.name), 0);
  const totalCapacity = streamList.reduce((sum, s) => sum + (s.capacity || 0), 0);
  const occupancy = totalCapacity ? Math.round((totalEnrolled / totalCapacity) * 100) : 0;
  const isFull = totalCapacity > 0 && occupancy >= 95;

  return (
    <div className={`${card} p-5 space-y-4 hover:shadow-md transition`}>
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${LEVEL_STYLES[c.level] || "bg-slate-100 text-slate-600"}`}>
            {LEVEL_LABELS[c.level] || c.level}
          </span>
          <h3 className="text-base font-bold mt-1.5 truncate">{c.name}</h3>
          <p className="text-xs text-slate-400">
            {c.streams.length
              ? `${c.streams.length} stream${c.streams.length > 1 ? "s" : ""}: ${c.streams.map((s) => s.name).join(", ")}`
              : "No streaming"}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            <i className="fa-solid fa-location-dot mr-1" />{c.room || "No room set"}
          </p>
          {c.isGraduating ? (
            <p className="text-[10px] font-semibold text-red-600 mt-1">
              <i className="fa-solid fa-graduation-cap mr-1" />Graduating class
            </p>
          ) : c.promotesTo ? (
            <p className="text-[10px] font-semibold text-emerald-600 mt-1">
              <i className="fa-solid fa-arrow-right mr-1" />Promotes to {c.promotesTo.name}
            </p>
          ) : (
            <p className="text-[10px] font-semibold text-slate-400 mt-1">No promotion mapped</p>
          )}
        </div>
        <div className="flex gap-1 shrink-0 print:hidden">
          <button onClick={onEdit} title="Edit class" className="p-1.5 text-slate-400 hover:text-orange-600">
            <i className="fa-solid fa-pen-to-square" />
          </button>
          <button onClick={onDelete} title="Delete class" className="p-1.5 text-slate-400 hover:text-red-600">
            <i className="fa-solid fa-trash" />
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        {streamList.map((s) => {
          const t = teacherFor(c._id, s.name);
          return (
            <div key={s.name || "main"} className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-lg text-xs">
              <span className="font-semibold text-slate-700">{s.name || c.name}</span>
              <span className={t ? "text-slate-800" : "text-red-600 italic"}>
                {t ? t.user?.fullName : "No class teacher"}
              </span>
            </div>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs">
          <span className="text-slate-500">Occupancy</span>
          <span className="font-bold">
            {totalEnrolled}{totalCapacity ? ` / ${totalCapacity}` : ""} students
          </span>
        </div>
        {totalCapacity > 0 && (
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full ${isFull ? "bg-red-500" : "bg-orange-500"}`}
              style={{ width: `${Math.min(occupancy, 100)}%` }}
            />
          </div>
        )}
      </div>

      {performance ? (
        <div className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-lg text-xs">
          <span className="text-slate-500">
            Avg. score{performance.lastExamName ? ` (${performance.lastExamName})` : ""}
          </span>
          <span className={`font-bold ${performance.averagePercentage >= 50 ? "text-emerald-600" : "text-red-600"}`}>
            {performance.averagePercentage}%
          </span>
        </div>
      ) : (
        <p className="text-[11px] text-slate-400 italic">No approved results yet</p>
      )}

      <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-[11px] font-semibold print:hidden">
        <button onClick={onManageTeachers} className="py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700">
          <i className="fa-solid fa-chalkboard-user text-orange-500 mr-1" />Teachers
        </button>
        <button onClick={onRebalance} className="py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700">
          <i className="fa-solid fa-shuffle text-orange-500 mr-1" />Rebalance
        </button>
        <button onClick={onRoster} className="py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700">
          <i className="fa-solid fa-list-ul text-orange-500 mr-1" />Roster
        </button>
      </div>
    </div>
  );
}
