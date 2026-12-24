import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import MarksSheet from "../marks/MarksSheet";
import RubricSheet from "../marks/RubricSheet";
import { Chip, Confirm } from "../admin/exams/examKit";

export default function ResultEntry({ assignments, initialIndex = 0 }) {
  const [idx, setIdx] = useState(initialIndex);
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [mode, setMode] = useState("marks");
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [asking, setAsking] = useState(false);
  const a = assignments[idx];
  const classId = a?.class?._id;
  const subjectId = a?.subject?._id;
  const stream = a?.stream || "";
  const exam = exams.find((e) => e._id === examId);

  useEffect(() => {
    setExams([]);
    setExamId("");
    if (!classId) return;
    let alive = true;
    API.get("/exams", { params: { classId } })
      .then((res) => {
        if (!alive) return;
        const list = res.data.exams.filter((e) => e.status !== "draft");
        setExams(list);
        setExamId(list[0]?._id || "");
      })
      .catch(() => toast.error("Failed to load exams"));
    return () => { alive = false; };
  }, [classId]);

  useEffect(() => {
    setSubmissions([]);
    if (!examId) return;
    let alive = true;
    API.get(`/exams/${examId}/submissions`)
      .then((r) => alive && setSubmissions(r.data.submissions))
      .catch(() => toast.error("Failed to load submission status"));
    return () => { alive = false; };
  }, [examId]);

  const onDirty = useCallback((v) => setDirty(v), []);
  const guard = (apply) => {
    const run = () => { setDirty(false); apply(); };
    if (dirty) setPending(() => run);
    else apply();
  };
  const answer = (yes) => {
    if (yes) pending();
    setPending(null);
  };

  const mine = submissions.filter((s) => s.class === classId && s.subject === subjectId && (!s.stream || s.stream === stream));
  const submitted = mine.some((s) => s.status === "submitted");
  const returned = !submitted && mine.find((s) => s.status === "returned");

  const submit = async (yes) => {
    setAsking(false);
    if (!yes) return;
    try {
      const res = await API.post(`/exams/${examId}/submissions`, { classId, subjectId, stream });
      setSubmissions((list) => [...list.filter((s) => s._id !== res.data.submission._id), res.data.submission]);
      toast.success("Marks submitted");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to submit");
    }
  };

  if (!assignments.length) return <p className="text-sm text-slate-400">You have no subject assignments yet.</p>;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-bold mb-2">1. Choose your class</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {assignments.map((x, i) => (
            <button key={i} onClick={() => i !== idx && guard(() => setIdx(i))}
              className={`text-left border rounded-2xl p-3 ${i === idx ? "border-orange-500 bg-orange-50" : "bg-white border-slate-200"}`}>
              <b className="block text-sm">{x.subject?.name}</b>
              <span className="text-xs text-slate-500">{x.class?.name} {x.stream}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold mb-2">2. Choose the exam</h3>
        <div className="flex flex-wrap gap-2">
          {exams.map((e) => (
            <Chip key={e._id} on={e._id === examId} onClick={() => e._id !== examId && guard(() => setExamId(e._id))}>
              {e.name} · {e.term}{e.status === "approved" && " · locked"}
            </Chip>
          ))}
          {!exams.length && <p className="text-xs text-slate-400">No open exams for this class.</p>}
        </div>
      </div>

      <div className="flex gap-2">
        {[["marks", "Marks"], ["rubric", "Rubric"]].map(([key, label]) => (
          <Chip key={key} on={mode === key} onClick={() => mode !== key && guard(() => setMode(key))}>{label}</Chip>
        ))}
      </div>

      {mode === "marks" && submitted && <p className="bg-emerald-50 text-emerald-800 text-sm rounded-xl p-3">Submitted. Ask an administrator to return these marks if you need to change them.</p>}
      {mode === "marks" && returned && <p className="bg-red-50 text-red-700 text-sm rounded-xl p-3">Returned for correction: {returned.note}</p>}

      {exam && a && mode === "marks" && (
        <MarksSheet key={`${examId}-${idx}`} exam={exam} classId={classId} subjectId={subjectId}
          stream={a.stream} studentsUrl="/students/roster" onDirty={onDirty} />
      )}
      {exam && a && mode === "rubric" && (
        <RubricSheet key={`${examId}-${idx}`} examId={examId} classId={classId} subjectId={subjectId}
          stream={a.stream} studentsUrl="/students/roster" onDirty={onDirty} />
      )}

      {mode === "marks" && exam?.status === "open" && !submitted && (
        <button onClick={() => setAsking(true)} disabled={dirty}
          className="w-full bg-emerald-600 disabled:opacity-50 text-white text-sm font-bold py-3 rounded-xl">
          {dirty ? "Save your marks before submitting" : "3. Submit marks for approval"}
        </button>
      )}
      {asking && <Confirm message="Submit these marks? You won’t be able to edit them unless they are returned." onAnswer={submit} />}
      {pending && <Confirm message="Discard unsaved entries?" onAnswer={answer} />}
    </div>
  );
}
