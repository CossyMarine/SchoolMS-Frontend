import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

export default function RubricSheet({ examId, classId, subjectId, stream, studentsUrl, onDirty }) {
  const [sheet, setSheet] = useState(null);
  const [rows, setRows] = useState({});
  const [dirty, setDirty] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const changes = Object.keys(dirty).length;

  useEffect(() => { onDirty?.(changes > 0); }, [changes, onDirty]);

  useEffect(() => {
    let alive = true;
    setSheet(null); setDirty({}); setError("");
    Promise.all([
      API.get(`/rubrics/exams/${examId}/class/${classId}/subject/${subjectId}`),
      API.get(studentsUrl, { params: { classId, stream: stream || undefined } }),
    ]).then(([r, s]) => {
      if (!alive) return;
      setRows(Object.fromEntries(r.data.results.map((x) => [x.student, {
        comment: x.comment || "",
        ratings: Object.fromEntries(x.ratings.map((y) => [y.criterionId, y.code])),
      }])));
      setSheet({ ...r.data, students: s.data.students });
    }).catch((err) => alive && setError(err.response?.data?.message || "Failed to load"));
    return () => { alive = false; };
  }, [examId, classId, subjectId, stream, studentsUrl]);

  if (error) return <p className="text-sm text-slate-500 border border-dashed rounded-2xl p-6 text-center">{error}</p>;
  if (!sheet) return <p className="text-sm text-slate-400 text-center p-6">Loading…</p>;
  const { rubric, students, locked } = sheet;

  const change = (id, patch) => {
    setRows((p) => ({ ...p, [id]: { ratings: {}, comment: "", ...p[id], ...patch } }));
    setDirty((p) => ({ ...p, [id]: true }));
  };
  const save = async () => {
    setSaving(true);
    try {
      const entries = Object.keys(dirty).map((id) => ({
        studentId: id,
        comment: rows[id].comment,
        ratings: Object.entries(rows[id].ratings).map(([criterionId, code]) => ({ criterionId, code })),
      }));
      await API.post(`/rubrics/exams/${examId}`, { classId, subjectId, entries });
      setDirty({});
      toast.success("Assessments saved");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save");
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">{rubric.levels.map((l) => `${l.code} = ${l.label}`).join(" · ")}</p>
      {students.map((s) => {
        const row = rows[s._id] || { ratings: {}, comment: "" };
        const done = rubric.criteria.filter((c) => row.ratings[c._id]).length;
        return (
          <div key={s._id} className={`bg-white border rounded-2xl p-4 space-y-3 ${dirty[s._id] ? "border-orange-300" : "border-slate-200"}`}>
            <div className="flex justify-between gap-2">
              <b className="text-sm">{s.firstName} {s.lastName}</b>
              <span className={`text-xs font-bold ${done === rubric.criteria.length ? "text-emerald-600" : "text-slate-400"}`}>{done}/{rubric.criteria.length}</span>
            </div>
            {rubric.criteria.map((c) => (
              <div key={c._id} className="space-y-1">
                <p className="text-xs font-semibold">{c.name}<span className="block font-normal text-slate-400">{c.description}</span></p>
                <div className="flex flex-wrap gap-1">
                  {rubric.levels.map((l) => (
                    <button key={l.code} disabled={locked} title={l.label} aria-pressed={row.ratings[c._id] === l.code}
                      onClick={() => change(s._id, { ratings: { ...row.ratings, [c._id]: l.code } })}
                      className={`min-w-[3.5rem] px-3 py-2 rounded-lg border text-xs font-bold ${row.ratings[c._id] === l.code ? "bg-orange-500 border-orange-500 text-white" : "border-slate-200 text-slate-600"}`}>
                      {l.code}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <input disabled={locked} value={row.comment} onChange={(e) => change(s._id, { comment: e.target.value })}
              placeholder="Comment (optional)" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
          </div>
        );
      })}
      {!locked && (
        <button onClick={save} disabled={!changes || saving} className="sticky bottom-2 w-full bg-orange-500 disabled:opacity-50 text-white text-sm font-bold py-3 rounded-xl">
          {saving ? "Saving…" : changes ? `Save ${changes} assessment(s)` : "All changes saved"}
        </button>
      )}
    </div>
  );
}
