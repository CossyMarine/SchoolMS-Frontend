// src/components/teacher/ResultEntry.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const fail = (err, msg) => toast.error(err.response?.data?.message || msg);
const select = "border border-gray-300 rounded-lg px-3 py-2 text-sm";

export default function ResultEntry({ assignments }) {
  const [idx, setIdx] = useState(0);
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [students, setStudents] = useState([]);
  const [scores, setScores] = useState({});
  const [comments, setComments] = useState({});
  const [dirty, setDirty] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const assignment = assignments[idx];
  const classId = assignment?.class?._id;
  const subjectId = assignment?.subject?._id;
  const stream = assignment?.stream || undefined;
  const exam = exams.find((e) => e._id === examId);
  const locked = exam?.status === "approved";

  useEffect(() => {
    setExams([]);
    setExamId("");
    if (!classId) return;
    let alive = true;
    API.get("/exams", { params: { classId } })
      .then((res) => {
        if (!alive) return;
        setExams(res.data.exams);
        setExamId(res.data.exams[0]?._id || "");
      })
      .catch((err) => fail(err, "Failed to load exams"));
    return () => { alive = false; };
  }, [classId]);

  useEffect(() => {
    setStudents([]);
    setScores({});
    setComments({});
    setDirty({});
    if (!examId || !classId || !subjectId) return;
    let alive = true;
    setLoading(true);
    Promise.all([
      API.get("/students/roster", { params: { classId, stream } }),
      API.get(`/exams/${examId}/class/${classId}`),
    ])
      .then(([s, r]) => {
        if (!alive) return;
        const m = {};
        const c = {};
        r.data.results
          .filter((x) => x.subject?._id === subjectId && x.student)
          .forEach((x) => {
            m[x.student._id] = Object.fromEntries(x.scores.map((sc) => [sc.componentId, String(sc.score)]));
            c[x.student._id] = x.teacherComment;
          });
        setStudents(s.data.students);
        setScores(m);
        setComments(c);
      })
      .catch((err) => alive && fail(err, "Failed to load marks"))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [examId, classId, subjectId, stream]);

  const hasChanges = Object.keys(dirty).length > 0;
  const guard = (apply) => (e) => {
    if (hasChanges && !confirm("Discard unsaved marks?")) return;
    apply(e.target.value);
  };

  const change = (studentId, componentId, value) => {
    setScores((p) => ({ ...p, [studentId]: { ...p[studentId], [componentId]: value } }));
    setDirty((p) => ({ ...p, [studentId]: true }));
  };

  const save = async () => {
    const filled = (s, c) => (scores[s._id]?.[c._id] ?? "") !== "";
    // blank boxes are left out, never sent as zero
    const entries = students
      .filter((s) => dirty[s._id] && exam.components.some((c) => filled(s, c)))
      .map((s) => ({
        studentId: s._id,
        comment: comments[s._id],
        scores: exam.components.filter((c) => filled(s, c)).map((c) => ({ componentId: c._id, score: Number(scores[s._id][c._id]) })),
      }));
    if (!entries.length) return toast.info("No marks to save");
    setSaving(true);
    try {
      await API.post(`/exams/${examId}/results`, { classId, subjectId, entries }, { timeout: 60000 });
      toast.success(`${entries.length} results saved`);
      setDirty({});
    } catch (err) {
      fail(err, "Failed to save results");
    } finally {
      setSaving(false);
    }
  };

  if (!assignments.length) return <p className="text-sm text-gray-400">You have no subject assignments yet.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <select value={idx} onChange={guard((v) => setIdx(Number(v)))} className={select}>
          {assignments.map((a, i) => (
            <option key={i} value={i}>{a.subject?.name} — {a.class?.name} {a.stream}</option>
          ))}
        </select>
        <select value={examId} onChange={guard(setExamId)} className={select}>
          {!exams.length && <option value="">No exams</option>}
          {exams.map((e) => (
            <option key={e._id} value={e._id}>{e.name} {e.status === "approved" ? "(locked)" : ""}</option>
          ))}
        </select>
      </div>

      {loading && <p className="text-sm text-gray-400">Loading…</p>}

      {exam && !loading && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600">
            <thead className="bg-gray-50 text-xs text-gray-500 uppercase font-semibold border-b border-gray-200">
              <tr>
                <th className="px-4 py-3">Student</th>
                {exam.components.map((c) => (
                  <th key={c._id} className="px-4 py-3">{c.name} (/{c.maxScore})</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {students.map((s) => (
                <tr key={s._id}>
                  <td className="px-4 py-2 font-semibold text-gray-900">{s.firstName} {s.lastName}</td>
                  {exam.components.map((c) => (
                    <td key={c._id} className="px-4 py-2">
                      <input
                        type="number"
                        min={0}
                        max={c.maxScore}
                        disabled={locked || saving}
                        value={scores[s._id]?.[c._id] ?? ""}
                        onChange={(e) => change(s._id, c._id, e.target.value)}
                        className="w-16 border border-gray-300 rounded px-2 py-1 text-sm disabled:bg-gray-100"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!locked && (
            <div className="p-4 border-t border-gray-200">
              <button
                onClick={save}
                disabled={saving || !hasChanges}
                className="bg-brand-orange hover:bg-brand-orange-hover disabled:opacity-60 text-white text-sm font-semibold px-5 py-2 rounded-lg"
              >
                {saving ? "Saving…" : "Save Results"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
