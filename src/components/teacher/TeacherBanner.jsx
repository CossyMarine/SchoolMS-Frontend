import { useEffect, useState } from "react";
import API from "../../api/axios";

const pill = "rounded-full px-2.5 py-1 bg-white/20";

export default function TeacherBanner({ mode, name, assignments, classTeacherOf }) {
  const [learners, setLearners] = useState(null);
  const [period, setPeriod] = useState("");
  const isClass = mode === "class" && classTeacherOf?.class;

  useEffect(() => {
    API.get("/school-config")
      .then((r) => {
        const year = r.data.school.academicYears?.find((y) => y.isCurrent);
        const term = year?.terms?.find((t) => t.isCurrent)?.name;
        setPeriod([term, year?.year].filter(Boolean).join(" "));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    setLearners(null);
    const groups = isClass ? [classTeacherOf] : assignments.filter((a) => a.class);
    Promise.all(groups.map((g) => API.get("/students/roster", { params: { classId: g.class._id, stream: g.stream || undefined } })))
      .then((list) => alive && setLearners(new Set(list.flatMap((r) => r.data.students.map((s) => s._id))).size))
      .catch(() => {});
    return () => { alive = false; };
  }, [isClass, assignments, classTeacherOf]);

  const subjects = [...new Set(assignments.map((a) => a.subject?.name).filter(Boolean))];
  const classes = new Set(assignments.map((a) => `${a.class?._id}:${a.stream || ""}`)).size;
  const own = isClass ? `${classTeacherOf.class.name} ${classTeacherOf.stream || ""}`.trim() : "";

  return (
    <div className={`rounded-2xl p-5 md:p-6 text-white shadow-sm print:hidden bg-gradient-to-r ${isClass ? "from-slate-800 to-slate-600" : "from-orange-500 to-orange-400"}`}>
      <span className="text-[11px] font-bold uppercase tracking-wider opacity-80">{isClass ? "Class teacher" : "Subject teacher"}</span>
      <h2 className="text-2xl md:text-3xl font-bold truncate">{isClass ? own : name}</h2>
      <p className="text-xs md:text-sm opacity-90 mt-1">{isClass ? name : subjects.join(" · ") || "No subjects assigned yet"}</p>
      <div className="flex flex-wrap gap-2 mt-3 text-[11px] font-semibold">
        {!isClass && <span className={pill}>{classes} classes</span>}
        {learners !== null && <span className={pill}>{learners} learners</span>}
        {isClass && <span className={pill}>You teach: {assignments.filter((a) => a.class?._id === classTeacherOf.class._id).map((a) => a.subject?.name).join(", ") || "no subject here"}</span>}
        {period && <span className={pill}>{period}</span>}
      </div>
    </div>
  );
}
