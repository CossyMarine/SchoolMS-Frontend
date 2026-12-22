import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const fail = (err, msg) => toast.error(err.response?.data?.message || msg);
const input = "border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white";

export default function ResultEntry({ assignments, initialIndex = 0 }) {
  const [idx, setIdx] = useState(initialIndex);
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [compId, setCompId] = useState("");
  const [students, setStudents] = useState([]);
  const [scores, setScores] = useState({});
  const [meta, setMeta] = useState({}); // saved grade and comment per student
  const [dirty, setDirty] = useState({});
  const [saving, setSaving] = useState(false);

  const assignment = assignments[idx];
  const classId = assignment?.class?._id;
  const subjectId = assignment?.subject?._id;
  const stream = assignment?.stream || undefined;
  const exam = exams.find((e) => e._id === examId);
  const comps = exam?.components || [];
  const comp = comps.find((c) => c._id === compId) || comps[0];
  const locked = exam?.status === "approved";
  const hasChanges = Object.keys(dirty).length > 0;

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
    setMeta({});
    setDirty({});
    if (!examId || !classId || !subjectId) return;
    let alive = true;
    Promise.all([
      API.get("/students/roster", { params: { classId, stream } }),
      API.get(`/exams/${examId}/class/${classId}`),
    ])
      .then(([s, r]) => {
        if (!alive) return;
        const marks = {};
        const info = {};
        r.data.results
          .filter((x) => x.subject?._id === subjectId && x.student)
          .forEach((x) => {
            marks[x.student._id] = Object.fromEntries(x.scores.map((sc) => [sc.componentId, String(sc.score)]));
            info[x.student._id] = { grade: x.grade, comment: x.teacherComment };
          });
        setStudents(s.data.students);
        setScores(marks);
        setMeta(info);
      })
      .catch((err) => alive && fail(err, "Failed to load marks"));
    return () => { alive = false; };
  }, [examId, classId, subjectId, stream]);

  const value = (sid, cid) => scores[sid]?.[cid] ?? "";
  const invalid = (v, c) => v !== "" && (Number(v) < 0 || Number(v) > c.maxScore);

  const total = (sid) => {
    if (!comps.length || comps.some((c) => value(sid, c._id) === "")) return null;
    const sum = comps.reduce((t, c) => t + (Number(value(sid, c._id)) / c.maxScore) * c.weight, 0);
    return Math.round(sum * 10) / 10;
  };

  const guard = (apply) => (e) => {
    if (hasChanges && !window.confirm("Discard unsaved marks?")) return;
    apply(e.target.value);
  };

  const change = (sid, v) => {
    setScores((p) => ({ ...p, [sid]: { ...p[sid], [comp._id]: v } }));
    setDirty((p) => ({ ...p, [sid]: true }));
  };

  const save = async () => {
    if (students.some((s) => comps.some((c) => invalid(value(s._id, c._id), c)))) {
      return toast.error("Fix the scores that are out of range");
    }
    // blank boxes are left out, never sent as zero
    const entries = students
      .filter((s) => dirty[s._id])
      .map((s) => ({
        studentId: s._id,
        comment: meta[s._id]?.comment,
        scores: comps
          .filter((c) => value(s._id, c._id) !== "")
          .map((c) => ({ componentId: c._id, score: Number(value(s._id, c._id)) })),
      }))
      .filter((e) => e.scores.length);
    if (!entries.length) return toast.info("No marks to save");
    setSaving(true);
    try {
      const res = await API.post(`/exams/${examId}/results`, { classId, subjectId, entries }, { timeout: 60000 });
      setMeta((m) => ({
        ...m,
        ...Object.fromEntries(res.data.results.map((r) => [r.student, { grade: r.grade, comment: r.teacherComment }])),
      }));
      setDirty({});
      toast.success(`${entries.length} results saved`);
    } catch (err) {
      fail(err, "Failed to save results");
    } finally {
      setSaving(false);
    }
  };

  if (!assignments.length) return <p className="text-sm text-slate-400">You have no subject assignments yet.</p>;

  const entered = comp ? students.filter((s) => value(s._id, comp._id) !== "").length : 0;
  const others = comps.filter((c) => c._id !== comp?._id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select value={idx} onChange={guard((v) => setIdx(Number(v)))} className={input}>
          {assignments.map((a, i) => (
            <option key={i} value={i}>{a.class?.name} {a.stream} · {a.subject?.name}</option>
          ))}
        </select>
        <select value={examId} onChange={guard(setExamId)} className={input}>
          {!exams.length && <option value="">No exams</option>}
          {exams.map((e) => <option key={e._id} value={e._id}>{e.name}{locked && e._id === examId ? " (locked)" : ""}</option>)}
        </select>
        <select value={comp?._id || ""} onChange={(e) => setCompId(e.target.value)} className={input}>
          {comps.map((c) => <option key={c._id} value={c._id}>{c.name} ({c.weight}%)</option>)}
        </select>
        {!locked && (
          <button onClick={save} disabled={saving || !hasChanges} className="bg-orange-500 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-lg">
            {saving ? "Saving…" : "Save marks"}
          </button>
        )}
      </div>

      {comp && (
        <>
          <div>
            <p className="text-xs text-slate-500 mb-1">{entered} of {students.length} entered</p>
            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-orange-500" style={{ width: `${students.length ? (entered / students.length) * 100 : 0}%` }} />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 hidden sm:table-cell">Adm</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Score (/{comp.maxScore})</th>
                  {others.map((c) => <th key={c._id} className="px-4 py-3 hidden sm:table-cell">{c.name}</th>)}
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s._id}>
                    <td className="px-4 py-2 font-mono hidden sm:table-cell">{s.admissionNumber}</td>
                    <td className="px-4 py-2 font-semibold">{s.firstName} {s.lastName}</td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        min={0}
                        max={comp.maxScore}
                        disabled={locked || saving}
                        value={value(s._id, comp._id)}
                        onChange={(e) => change(s._id, e.target.value)}
                        className={`w-20 border rounded-lg px-2 py-1.5 disabled:bg-slate-100 ${invalid(value(s._id, comp._id), comp) ? "border-red-500" : "border-slate-300"}`}
                      />
                    </td>
                    {others.map((c) => (
                      <td key={c._id} className="px-4 py-2 text-slate-500 hidden sm:table-cell">{value(s._id, c._id) || "—"}</td>
                    ))}
                    <td className="px-4 py-2 font-bold">{total(s._id) === null ? "—" : `${total(s._id)}%`}</td>
                    <td className="px-4 py-2">{dirty[s._id] ? "—" : meta[s._id]?.grade || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
