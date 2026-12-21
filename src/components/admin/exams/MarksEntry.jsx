// src/components/admin/exams/MarksEntry.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const card = "bg-white rounded-xl border border-slate-200";
const field = "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";
const fail = (err, msg) => toast.error(err.response?.data?.message || msg);

export default function MarksEntry() {
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [examId, setExamId] = useState("");
  const [classId, setClassId] = useState("");
  const [stream, setStream] = useState("");
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState({});
  const [comments, setComments] = useState({});
  const [dirty, setDirty] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const exam = exams.find((e) => e._id === examId);
  const classDoc = classes.find((c) => c._id === classId);
  const locked = exam?.status === "approved";
  const components = exam?.components || [];

  useEffect(() => {
    Promise.all([API.get("/exams"), API.get("/classes")])
      .then(([e, c]) => {
        setExams(e.data.exams || []);
        setClasses(c.data.classes || []);
      })
      .catch((err) => fail(err, "Failed to load exams"));
  }, []);

  useEffect(() => {
    setSubjects([]);
    setSubjectId("");
    if (!classId) return;
    let alive = true;
    API.get("/class-subjects", { params: { classId } })
      .then((res) => {
        if (!alive) return;
        const list = [...res.data.compulsory, ...res.data.optional].map((r) => r.subject).filter(Boolean);
        setSubjects(list);
        setSubjectId(list[0]?._id || "");
      })
      .catch((err) => fail(err, "Failed to load subjects"));
    return () => { alive = false; };
  }, [classId]);

  useEffect(() => {
    setStudents([]);
    setMarks({});
    setComments({});
    setDirty({});
    if (!examId || !classId || !subjectId) return;
    let alive = true;
    setLoading(true);
    Promise.all([
      API.get("/students", { params: { classId, stream: stream || undefined } }),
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
        setMarks(m);
        setComments(c);
      })
      .catch((err) => alive && fail(err, "Failed to load marks"))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [examId, classId, stream, subjectId]);

  const hasChanges = Object.keys(dirty).length > 0;
  const guard = (apply) => (e) => {
    if (hasChanges && !confirm("Discard unsaved marks?")) return;
    apply(e.target.value);
  };

  const setMark = (studentId, componentId, value) => {
    setMarks((p) => ({ ...p, [studentId]: { ...p[studentId], [componentId]: value } }));
    setDirty((p) => ({ ...p, [studentId]: true }));
  };

  const invalid = (v, max) => v !== undefined && v !== "" && (Number(v) < 0 || Number(v) > max);
  const filled = (id, c) => (marks[id]?.[c._id] ?? "") !== "";

  const totalOf = (id) =>
    components.length && components.every((c) => filled(id, c))
      ? components.reduce((sum, c) => sum + (Number(marks[id][c._id]) / c.maxScore) * c.weight, 0)
      : null;

  const hasInvalid = students.some((s) => components.some((c) => invalid(marks[s._id]?.[c._id], c.maxScore)));

  const nextRow = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const { row, col } = e.target.dataset;
    document.querySelector(`input[data-row="${Number(row) + 1}"][data-col="${col}"]`)?.focus();
  };

  const save = async () => {
    // blank boxes are left out, so they are never stored as zero
    const entries = students
      .filter((s) => dirty[s._id] && components.some((c) => filled(s._id, c)))
      .map((s) => ({
        studentId: s._id,
        comment: comments[s._id],
        scores: components.filter((c) => filled(s._id, c)).map((c) => ({ componentId: c._id, score: Number(marks[s._id][c._id]) })),
      }));
    if (!entries.length) return toast.info("No marks to save");
    setSaving(true);
    try {
      await API.post(`/exams/${examId}/results`, { classId, subjectId, entries }, { timeout: 60000 });
      toast.success(`${entries.length} results saved`);
      setDirty({});
    } catch (err) {
      fail(err, "Failed to save marks");
    } finally {
      setSaving(false);
    }
  };

  const examClasses = exam?.classes || [];
  const done = students.filter((s) => totalOf(s._id) !== null).length;

  return (
    <div className="space-y-4">
      <div className={`${card} p-3 flex flex-wrap gap-2 items-center`}>
        <select
          value={examId}
          onChange={guard((v) => { setExamId(v); setClassId(""); setStream(""); })}
          className={field}
        >
          <option value="">Select exam</option>
          {exams.map((e) => (
            <option key={e._id} value={e._id}>{e.name} · {e.term} {e.academicYear}</option>
          ))}
        </select>
        <select value={classId} onChange={guard((v) => { setClassId(v); setStream(""); })} className={field} disabled={!exam}>
          <option value="">Select class</option>
          {examClasses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        {classDoc?.streams?.length > 0 && (
          <select value={stream} onChange={guard(setStream)} className={field}>
            <option value="">All streams</option>
            {classDoc.streams.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
          </select>
        )}
        <select value={subjectId} onChange={guard(setSubjectId)} className={field} disabled={!subjects.length}>
          {!subjects.length && <option value="">No subjects</option>}
          {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        <span className="flex-1" />
        {hasChanges && <span className="text-xs font-semibold text-amber-600">Unsaved changes</span>}
        <button
          onClick={save}
          disabled={saving || locked || !hasChanges || hasInvalid}
          className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 text-white text-xs font-semibold px-4 py-2 rounded-lg"
        >
          {saving ? "Saving…" : "Save marks"}
        </button>
      </div>

      {!examId || !classId || !subjectId ? (
        <p className={`${card} p-10 text-center text-sm text-slate-400`}>Choose an exam, class and subject.</p>
      ) : loading ? (
        <p className={`${card} p-10 text-center text-sm text-slate-400`}>Loading…</p>
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <p className="px-5 py-3 text-xs text-slate-500">
            {done} of {students.length} complete{locked ? " · Approved and locked" : ""}
          </p>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">Adm no.</th>
                <th className="px-5 py-3">Student</th>
                {components.map((c) => (
                  <th key={c._id} className="px-3 py-3">{c.name} (/{c.maxScore})</th>
                ))}
                <th className="px-5 py-3">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.length === 0 && (
                <tr><td colSpan={components.length + 3} className="px-5 py-8 text-center text-slate-400">No students in this class yet.</td></tr>
              )}
              {students.map((s, row) => {
                const total = totalOf(s._id);
                return (
                  <tr key={s._id}>
                    <td className="px-5 py-2 font-mono font-semibold">{s.admissionNumber}</td>
                    <td className="px-5 py-2 whitespace-nowrap">{s.firstName} {s.lastName}</td>
                    {components.map((c, col) => (
                      <td key={c._id} className="px-3 py-2">
                        <input
                          type="number"
                          min="0"
                          max={c.maxScore}
                          data-row={row}
                          data-col={col}
                          onKeyDown={nextRow}
                          disabled={locked || saving}
                          value={marks[s._id]?.[c._id] ?? ""}
                          onChange={(e) => setMark(s._id, c._id, e.target.value)}
                          className={`${field} w-20 ${invalid(marks[s._id]?.[c._id], c.maxScore) ? "!border-red-500 !bg-red-50" : ""}`}
                        />
                      </td>
                    ))}
                    <td className="px-5 py-2 font-semibold">{total === null ? "—" : `${total.toFixed(1)}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
