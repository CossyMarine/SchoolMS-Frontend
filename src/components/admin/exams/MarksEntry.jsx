import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import MarksSheet from "../../marks/MarksSheet";
import { Chip, Card, Confirm } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Failed to load");

export default function MarksEntry() {
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [pick, setPick] = useState({ examId: "", classId: "", stream: "", subjectId: "" });
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(null);
  const exam = exams.find((e) => e._id === pick.examId);
  const cls = classes.find((c) => c._id === pick.classId);

  useEffect(() => {
    API.get("/exams").then((r) => setExams(r.data.exams.filter((e) => e.status !== "draft"))).catch(fail);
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
  const choose = (change) => {
    const apply = () => { setDirty(false); setPick((p) => ({ ...p, ...change })); };
    if (dirty) setPending(() => apply);
    else apply();
  };
  const answer = (yes) => {
    if (yes) pending();
    setPending(null);
  };
  // subjects this exam actually includes for the class
  const included = exam?.subjects?.length
    ? subjects.filter((s) => exam.subjects.some((x) => x.class === pick.classId && x.subject === s._id))
    : subjects;

  const step = (title, key, options, reset) => (
    <Card title={title}>
      <div className="flex flex-wrap gap-2">
        {options.map(([value, text]) => (
          <Chip key={value} on={pick[key] === value} onClick={() => pick[key] !== value && choose({ ...reset, [key]: value })}>{text}</Chip>
        ))}
        {!options.length && <p className="text-xs text-slate-400">Nothing to choose yet.</p>}
      </div>
    </Card>
  );

  return (
    <div className="space-y-3">
      {step("1. Exam", "examId", exams.map((e) => [e._id, `${e.name} · ${e.term} ${e.academicYear}`]), { classId: "", stream: "", subjectId: "" })}
      {exam && step("2. Class", "classId", exam.classes.map((c) => [c._id, c.name]), { stream: "", subjectId: "" })}
      {cls?.streams?.length > 0 && step("Stream", "stream", [["", "All streams"], ...cls.streams.map((s) => [s.name, s.name])])}
      {pick.classId && step("3. Subject", "subjectId", included.map((s) => [s._id, s.name]))}
      {exam && pick.classId && pick.subjectId && (
        <MarksSheet key={Object.values(pick).join("-")} exam={exam} classId={pick.classId} subjectId={pick.subjectId}
          stream={pick.stream} studentsUrl="/students" onDirty={onDirty} />
      )}
      {pending && <Confirm message="Discard unsaved marks?" onAnswer={answer} />}
    </div>
  );
}
