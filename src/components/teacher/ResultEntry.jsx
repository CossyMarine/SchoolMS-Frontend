import { useCallback, useEffect, useState } from "react";
import API from "../../api/axios";
import MarksSheet from "../marks/MarksSheet";

const input = "border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white";

export default function ResultEntry({ assignments, initialIndex = 0 }) {
  const [idx, setIdx] = useState(initialIndex);
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [dirty, setDirty] = useState(false);
  const a = assignments[idx];
  const classId = a?.class?._id;
  const exam = exams.find((e) => e._id === examId);

  useEffect(() => {
    setExams([]);
    setExamId("");
    if (!classId) return;
    let alive = true;
    API.get("/exams", { params: { classId } }).then((res) => {
      if (!alive) return;
      setExams(res.data.exams);
      setExamId(res.data.exams[0]?._id || "");
    });
    return () => { alive = false; };
  }, [classId]);

  const onDirty = useCallback((v) => setDirty(v), []);
  const guard = (apply) => (e) => {
    if (dirty && !window.confirm("Discard unsaved marks?")) return;
    setDirty(false);
    apply(e.target.value);
  };

  if (!assignments.length) return <p className="text-sm text-slate-400">You have no subject assignments yet.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select value={idx} onChange={guard((v) => setIdx(Number(v)))} className={input}>
          {assignments.map((x, i) => <option key={i} value={i}>{x.class?.name} {x.stream} · {x.subject?.name}</option>)}
        </select>
        <select value={examId} onChange={guard(setExamId)} className={input}>
          {!exams.length && <option value="">No exams</option>}
          {exams.map((e) => <option key={e._id} value={e._id}>{e.name} · {e.term}</option>)}
        </select>
      </div>
      {exam && a && (
        <MarksSheet
          key={`${examId}-${idx}`}
          exam={exam}
          classId={classId}
          subjectId={a.subject?._id}
          stream={a.stream}
          studentsUrl="/students/roster"
          onDirty={onDirty}
        />
      )}
    </div>
  );
}
