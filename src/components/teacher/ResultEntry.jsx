import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import MarksSheet from "../marks/MarksSheet";
import { Chip, Confirm } from "../admin/exams/examKit";

export default function ResultEntry({ assignments, initialIndex = 0 }) {
  const [idx, setIdx] = useState(initialIndex);
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(null);
  const a = assignments[idx];
  const classId = a?.class?._id;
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

  const onDirty = useCallback((v) => setDirty(v), []);
  const guard = (apply) => (dirty ? setPending(() => apply) : apply());
  const answer = (yes) => {
    if (yes) { setDirty(false); pending(); }
    setPending(null);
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

      {exam && a && (
        <MarksSheet key={`${examId}-${idx}`} exam={exam} classId={classId} subjectId={a.subject?._id}
          stream={a.stream} studentsUrl="/students/roster" onDirty={onDirty} />
      )}
      {pending && <Confirm message="Discard unsaved marks?" onAnswer={answer} />}
    </div>
  );
}
