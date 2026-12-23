import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const input = "border border-slate-300 rounded-lg px-2 py-1.5 text-xs w-20 disabled:bg-slate-100";
const fail = (err, msg) => toast.error(err.response?.data?.message || msg);
const blank = (v) => v === undefined || v === null || v === "";
const out = (v, max) => !blank(v) && !(Number(v) >= 0 && Number(v) <= max);

export default function MarksSheet({ exam, classId, subjectId, stream, studentsUrl, onDirty }) {
  const [students, setStudents] = useState(null);
  const [rows, setRows] = useState({});
  const [dirty, setDirty] = useState({});
  const [saving, setSaving] = useState(false);

  const linked = exam.components.some((c) => c.usesPapers);
  const setup = linked ? exam.paperSetups?.find((s) => s.class === classId && s.subject === subjectId) : null;
  const papers = setup?.papers || [];
  const comps = setup ? exam.components.filter((c) => !c.usesPapers) : exam.components;
  const locked = exam.status === "approved";
  const hasChanges = Object.keys(dirty).length > 0;

  useEffect(() => { onDirty?.(hasChanges); }, [hasChanges, onDirty]);

  const toRow = (r) => ({
    scores: Object.fromEntries((r.scores || []).map((s) => [s.componentId, String(s.score)])),
    papers: Object.fromEntries((r.paperScores || []).map((p) => [p.paperId, {
      score: blank(p.score) ? "" : String(p.score),
      state: p.state === "absent" || p.state === "exempt" ? p.state : "",
    }])),
    comment: r.teacherComment,
    total: r.totalPercentage,
    grade: r.grade,
  });

  useEffect(() => {
    let alive = true;
    Promise.all([
      API.get(studentsUrl, { params: { classId, stream: stream || undefined } }),
      API.get(`/exams/${exam._id}/class/${classId}`),
    ])
      .then(([s, r]) => {
        if (!alive) return;
        const saved = r.data.results.filter((x) => x.subject?._id === subjectId && x.student);
        setRows(Object.fromEntries(saved.map((x) => [x.student._id, toRow(x)])));
        setStudents(s.data.students);
      })
      .catch((err) => alive && fail(err, "Failed to load marks"));
    return () => { alive = false; };
  }, [exam._id, classId, subjectId, stream, studentsUrl]);

  if (!students) return <p className="text-sm text-slate-400">Loading…</p>;

  const change = (id, patch) => {
    setRows((p) => ({ ...p, [id]: { ...p[id], ...patch(p[id] || {}) } }));
    setDirty((p) => ({ ...p, [id]: true }));
  };
  const setScore = (id, cid, v) => change(id, (r) => ({ scores: { ...r.scores, [cid]: v } }));
  const setPaper = (id, pid, patch) =>
    change(id, (r) => ({ papers: { ...r.papers, [pid]: { ...r.papers?.[pid], ...patch } } }));

  const hasInvalid = students.some((s) =>
    comps.some((c) => out(rows[s._id]?.scores?.[c._id], c.maxScore)) ||
    papers.some((p) => out(rows[s._id]?.papers?.[p._id]?.score, p.maxScore))
  );

  const save = async () => {
    const entries = students
      .filter((s) => dirty[s._id])
      .map((s) => {
        const r = rows[s._id] || {};
        return {
          studentId: s._id,
          comment: r.comment,
          scores: comps.filter((c) => !blank(r.scores?.[c._id])).map((c) => ({ componentId: c._id, score: Number(r.scores[c._id]) })),
          ...(setup && {
            paperScores: papers.map((p) => {
              const m = r.papers?.[p._id];
              return { paperId: p._id, score: m?.state ? "" : m?.score ?? "", state: m?.state || undefined };
            }),
          }),
        };
      })
      .filter((e) => linked || e.scores.length);
    if (!entries.length) return toast.info("No marks to save");
    setSaving(true);
    try {
      const res = await API.post(`/exams/${exam._id}/results`, { classId, subjectId, entries }, { timeout: 60000 });
      setRows((p) => ({ ...p, ...Object.fromEntries(res.data.results.map((x) => [x.student, toRow(x)])) }));
      setDirty({});
      toast.success(`${entries.length} results saved`);
    } catch (err) {
      fail(err, "Failed to save marks");
    } finally {
      setSaving(false);
    }
  };

  const done = students.filter((s) => rows[s._id] && !blank(rows[s._id].total)).length;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <p className="text-xs text-slate-500">{done} of {students.length} with a total{locked ? " · locked" : ""}</p>
        {!locked && (
          <button onClick={save} disabled={saving || !hasChanges || hasInvalid} className="bg-orange-500 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-lg">
            {saving ? "Saving…" : "Save marks"}
          </button>
        )}
      </div>
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 text-slate-500 uppercase">
          <tr>
            <th className="px-4 py-3">Student</th>
            {comps.map((c) => <th key={c._id} className="px-3 py-3 whitespace-nowrap">{c.name} /{c.maxScore}</th>)}
            {papers.map((p) => <th key={p._id} className="px-3 py-3 whitespace-nowrap">{p.name} /{p.maxScore}{!p.required && " (opt)"}</th>)}
            <th className="px-3 py-3">Total</th>
            <th className="px-3 py-3">Grade</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {students.map((s) => {
            const r = rows[s._id] || {};
            return (
              <tr key={s._id}>
                <td className="px-4 py-2 whitespace-nowrap">
                  <b>{s.firstName} {s.lastName}</b>
                  <span className="block text-slate-400">{s.admissionNumber}</span>
                </td>
                {comps.map((c) => (
                  <td key={c._id} className="px-3 py-2">
                    <input type="number" disabled={locked || saving} value={r.scores?.[c._id] ?? ""} onChange={(e) => setScore(s._id, c._id, e.target.value)}
                      className={`${input} ${out(r.scores?.[c._id], c.maxScore) ? "!border-red-500" : ""}`} />
                  </td>
                ))}
                {papers.map((p) => {
                  const m = r.papers?.[p._id] || {};
                  return (
                    <td key={p._id} className="px-3 py-2">
                      <div className="flex gap-1">
                        <input type="number" disabled={locked || saving || !!m.state} value={m.state ? "" : m.score ?? ""}
                          onChange={(e) => setPaper(s._id, p._id, { score: e.target.value })}
                          className={`${input} ${out(m.score, p.maxScore) ? "!border-red-500" : ""}`} />
                        <select disabled={locked || saving} value={m.state || ""} onChange={(e) => setPaper(s._id, p._id, { state: e.target.value })} className="border border-slate-300 rounded-lg text-xs">
                          <option value="">–</option>
                          <option value="absent">Absent</option>
                          <option value="exempt">Exempt</option>
                        </select>
                      </div>
                      {!m.state && !blank(m.score) && <span className="text-slate-400">{Math.round((m.score / p.maxScore) * 100)}%</span>}
                    </td>
                  );
                })}
                <td className="px-3 py-2 font-bold">{dirty[s._id] || blank(r.total) ? "—" : `${r.total}%`}</td>
                <td className={`px-3 py-2 ${r.grade === "Incomplete" ? "text-red-600 font-bold" : ""}`}>{dirty[s._id] ? "—" : r.grade || "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
