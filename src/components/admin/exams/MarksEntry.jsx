import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import MarksSheet from "../../marks/MarksSheet";
import RubricSheet from "../../marks/RubricSheet";
import { Chip, Card, Confirm } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");

export default function MarksEntry() {
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [pick, setPick] = useState({ examId: "", classId: "", stream: "", subjectId: "" });
  const [mode, setMode] = useState("marks");
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(null);
  const [approving, setApproving] = useState(false);
  const exam = exams.find((e) => e._id === pick.examId);
  const cls = classes.find((c) => c._id === pick.classId);

  const loadExams = () => API.get("/exams").then((r) => setExams(r.data.exams.filter((e) => e.status !== "draft"))).catch(fail);
  useEffect(() => {
    loadExams();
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
  const guard = (apply) => {
    const run = () => { setDirty(false); apply(); };
    if (dirty) setPending(() => run);
    else apply();
  };
  const choose = (change) => guard(() => setPick((p) => ({ ...p, ...change })));
  const answer = (yes) => {
    if (yes) pending();
    setPending(null);
  };
  const approve = (yes) => {
    setApproving(false);
    if (!yes) return;
    API.post(`/rubrics/exams/${pick.examId}/approve`)
      .then(() => { toast.success("Exam approved"); loadExams(); }).catch(fail);
  };

  const included = exam?.subjects?.length
    ? subjects.filter((s) => exam.subjects.some((x) => x.class === pick.classId && x.subject === s._id))
    : subjects;
  const ready = exam && pick.classId && pick.subjectId;
  const sheetKey = `${Object.values(pick).join("-")}-${exam?.status}`;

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
      <div className="flex gap-2">
        {[["marks", "Marks"], ["rubric", "Rubric"]].map(([key, label]) => (
          <Chip key={key} on={mode === key} onClick={() => mode !== key && guard(() => setMode(key))}>{label}</Chip>
        ))}
      </div>
      {step("1. Exam", "examId", exams.map((e) => [e._id, `${e.name} · ${e.term} ${e.academicYear}`]), { classId: "", stream: "", subjectId: "" })}
      {exam && step("2. Class", "classId", exam.classes.map((c) => [c._id, c.name]), { stream: "", subjectId: "" })}
      {cls?.streams?.length > 0 && step("Stream", "stream", [["", "All streams"], ...cls.streams.map((s) => [s.name, s.name])])}
      {pick.classId && step("3. Subject", "subjectId", included.map((s) => [s._id, s.name]))}

      {ready && mode === "marks" && (
        <MarksSheet key={sheetKey} exam={exam} classId={pick.classId} subjectId={pick.subjectId}
          stream={pick.stream} studentsUrl="/students" onDirty={onDirty} />
      )}
      {ready && mode === "rubric" && (
        <RubricSheet key={sheetKey} examId={pick.examId} classId={pick.classId} subjectId={pick.subjectId}
          stream={pick.stream} studentsUrl="/students" onDirty={onDirty} />
      )}

      {mode === "rubric" && exam?.status === "open" && (
        <button onClick={() => setApproving(true)} disabled={dirty}
          className="w-full border border-emerald-600 text-emerald-700 disabled:opacity-50 text-sm font-bold py-3 rounded-xl">
          Approve rubric-only exam
        </button>
      )}
      {approving && <Confirm message="Approve and lock this exam? This can’t be undone." onAnswer={approve} />}
      {pending && <Confirm message="Discard unsaved entries?" onAnswer={answer} />}
    </div>
  );
}
