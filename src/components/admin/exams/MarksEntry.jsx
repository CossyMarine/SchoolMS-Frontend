import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import MarksSheet from "../../marks/MarksSheet";

const input = "border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white";
const fail = (err) => toast.error(err.response?.data?.message || "Failed to load");

export default function MarksEntry() {
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [pick, setPick] = useState({ examId: "", classId: "", stream: "", subjectId: "" });
  const [dirty, setDirty] = useState(false);
  const exam = exams.find((e) => e._id === pick.examId);
  const cls = classes.find((c) => c._id === pick.classId);

  useEffect(() => {
    API.get("/exams").then((r) => setExams(r.data.exams)).catch(fail);
    API.get("/classes").then((r) => setClasses(r.data.classes)).catch(fail);
  }, []);

  useEffect(() => {
    setSubjects([]);
    if (!pick.classId) return;
    let alive = true;
    API.get("/class-subjects", { params: { classId: pick.classId } })
      .then((r) => alive && setSubjects([...r.data.compulsory, ...r.data.optional].map((x) => x.subject).filter(Boolean)))
      .catch(fail);
    return () => { alive = false; };
  }, [pick.classId]);

  const onDirty = useCallback((v) => setDirty(v), []);
  const choose = (key, reset) => (e) => {
    if (dirty && !window.confirm("Discard unsaved marks?")) return;
    setDirty(false);
    setPick((p) => ({ ...p, ...reset, [key]: e.target.value }));
  };
  const select = (key, label, options, reset) => (
    <select className={input} value={pick[key]} onChange={choose(key, reset)}>
      <option value="">{label}</option>
      {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {select("examId", "Select exam", exams.map((e) => [e._id, `${e.name} · ${e.term} ${e.academicYear}`]), { classId: "", stream: "", subjectId: "" })}
        {select("classId", "Select class", (exam?.classes || []).map((c) => [c._id, c.name]), { stream: "", subjectId: "" })}
        {cls?.streams?.length > 0 && select("stream", "All streams", cls.streams.map((s) => [s.name, s.name]))}
        {select("subjectId", "Select subject", subjects.map((s) => [s._id, s.name]))}
      </div>
      {exam && pick.classId && pick.subjectId ? (
        <MarksSheet
          key={Object.values(pick).join("-")}
          exam={exam}
          classId={pick.classId}
          subjectId={pick.subjectId}
          stream={pick.stream}
          studentsUrl="/students"
          onDirty={onDirty}
        />
      ) : (
        <p className="text-sm text-slate-400">Choose an exam, class and subject.</p>
      )}
    </div>
  );
}
