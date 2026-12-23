import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const fail = (err, msg) => toast.error(err.response?.data?.message || msg);
const blank = (v) => v === undefined || v === null || v === "";
const out = (v, max) => !blank(v) && !(Number(v) >= 0 && Number(v) <= max);
const STATES = [["", "Present"], ["absent", "Absent"], ["exempt", "Exempt"]];
const STATE_TONE = { "": "text-emerald-700", absent: "text-red-600", exempt: "text-amber-600" };
const TONE = {
  done: "bg-emerald-100 text-emerald-700",
  dirty: "bg-orange-100 text-orange-700",
  warn: "bg-amber-100 text-amber-700",
  none: "bg-slate-100 text-slate-500",
};

const toRow = (r) => ({
  scores: Object.fromEntries((r.scores || []).map((s) => [s.componentId, String(s.score)])),
  papers: Object.fromEntries((r.paperScores || []).map((p) => [p.paperId, {
    score: blank(p.score) ? "" : String(p.score),
    state: p.state === "absent" || p.state === "exempt" ? p.state : "",
  }])),
  comment: r.teacherComment || "",
  total: r.totalPercentage,
  grade: r.grade,
});

/** Enter or arrow keys move down the same column */
const move = (e) => {
  const step = e.key === "Enter" || e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  e.preventDefault();
  const column = [...document.querySelectorAll(`input[data-col="${e.target.dataset.col}"]:not(:disabled)`)];
  column[column.indexOf(e.target) + step]?.focus();
};

function Mark({ label, max, value, col, disabled, onChange }) {
  const bad = out(value, max);
  return (
    <label className="block text-xs font-semibold text-slate-500">
      {label}
      <span className={`mt-1 flex items-center border rounded-lg bg-white focus-within:ring-2 focus-within:ring-orange-300 ${bad ? "border-red-500" : "border-slate-300"} ${disabled ? "bg-slate-100" : ""}`}>
        <input type="number" inputMode="decimal" data-col={col} disabled={disabled} value={value}
          onChange={(e) => onChange(e.target.value)} onKeyDown={move} onWheel={(e) => e.target.blur()}
          className="w-20 px-3 py-2 text-base font-bold text-slate-900 bg-transparent focus:outline-none" />
        <span className="pr-3 text-slate-400">/{max}</span>
      </span>
      {bad && <span className="block text-red-600 mt-1">Enter 0 to {max}</span>}
    </label>
  );
}

export default function MarksSheet({ exam, classId, subjectId, stream, studentsUrl, onDirty }) {
  const [students, setStudents] = useState(null);
  const [rows, setRows] = useState({});
  const [dirty, setDirty] = useState({});
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [notes, setNotes] = useState({});

  const linked = exam.components.some((c) => c.usesPapers);
  const setup = linked ? exam.paperSetups?.find((s) => s.class === classId && s.subject === subjectId) : null;
  const papers = setup?.papers || [];
  const comps = setup ? exam.components.filter((c) => !c.usesPapers) : exam.components;
  const locked = exam.status === "approved";
  const changes = Object.keys(dirty).length;

  useEffect(() => { onDirty?.(changes > 0); }, [changes, onDirty]);

  useEffect(() => {
    if (!changes) return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changes]);

  useEffect(() => {
    let alive = true;
    setStudents(null);
    setDirty({});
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

  if (!students) return <p className="text-sm text-slate-400 p-6 text-center">Loading marks…</p>;

  const change = (id, patch) => {
    setRows((p) => ({ ...p, [id]: { ...p[id], ...patch(p[id] || {}) } }));
    setDirty((p) => ({ ...p, [id]: true }));
  };
  const setPaper = (id, pid, patch) =>
    change(id, (r) => ({ papers: { ...r.papers, [pid]: { ...r.papers?.[pid], ...patch } } }));

  const excused = (r) => {
    const states = papers.map((p) => r?.papers?.[p._id]?.state);
    const filled = papers.every((p) => p.required === false || r?.papers?.[p._id]?.state || !blank(r?.papers?.[p._id]?.score));
    if (!papers.length || !filled || comps.some((c) => blank(r?.scores?.[c._id]))) return null;
    if (states.includes("absent")) return "Absent";
    return states.every((s) => s === "exempt") ? "Exempt" : null;
  };
  const status = (id) => {
    const r = rows[id];
    if (dirty[id]) return ["Not saved", "dirty"];
    if (!r) return ["Not entered", "none"];
    if (!blank(r.total)) return [`${r.total}% · ${r.grade || "—"}`, "done"];
    const why = excused(r);
    return why ? [why, "done"] : ["Missing marks", "warn"];
  };

  const done = students.filter((s) => status(s._id)[1] === "done").length;
  const percent = students.length ? Math.round((done / students.length) * 100) : 0;
  const shown = students.filter((s) =>
    `${s.firstName} ${s.lastName} ${s.admissionNumber}`.toLowerCase().includes(search.toLowerCase()) &&
    (filter === "all" || status(s._id)[1] !== "done")
  );
  const hasInvalid = students.some((s) =>
    comps.some((c) => out(rows[s._id]?.scores?.[c._id], c.maxScore)) ||
    papers.some((p) => !rows[s._id]?.papers?.[p._id]?.state && out(rows[s._id]?.papers?.[p._id]?.score, p.maxScore))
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

  const frozen = locked || saving;

  return (
    <div className="space-y-3">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex justify-between text-sm">
          <b>{done} of {students.length} students complete</b>
          <span className="text-slate-400">{locked ? "Approved and locked" : `${percent}%`}</span>
        </div>
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${percent}%` }} />
        </div>
        <div className="flex flex-wrap gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or admission number"
            className="flex-1 min-w-[12rem] border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300" />
          <div className="inline-flex bg-slate-100 rounded-xl p-1">
            {[["all", "All"], ["todo", "To do"]].map(([key, label]) => (
              <button key={key} onClick={() => setFilter(key)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold ${filter === key ? "bg-white text-orange-600 shadow-sm" : "text-slate-500"}`}>{label}</button>
            ))}
          </div>
        </div>
      </div>

      {!shown.length && <p className="text-sm text-slate-400 text-center border border-dashed rounded-2xl p-6">No students to show.</p>}

      {shown.map((s) => {
        const r = rows[s._id] || {};
        const [label, tone] = status(s._id);
        return (
          <div key={s._id} className={`bg-white border rounded-2xl p-4 space-y-3 ${dirty[s._id] ? "border-orange-300" : "border-slate-200"}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <b className="text-sm">{s.firstName} {s.lastName}</b>
                <span className="block text-xs text-slate-400">{s.admissionNumber}</span>
              </div>
              <span className={`text-xs font-bold px-3 py-1 rounded-full ${TONE[tone]}`}>{label}</span>
            </div>

            <div className="flex flex-wrap gap-4 items-start">
              {comps.map((c) => (
                <Mark key={c._id} label={c.name} max={c.maxScore} col={c._id} disabled={frozen} value={r.scores?.[c._id] ?? ""}
                  onChange={(v) => change(s._id, (row) => ({ scores: { ...row.scores, [c._id]: v } }))} />
              ))}
              {papers.map((p) => {
                const m = r.papers?.[p._id] || {};
                const state = m.state || "";
                return (
                  <div key={p._id} className="space-y-1">
                    <Mark label={`${p.name}${p.required === false ? " (optional)" : ""}`} max={p.maxScore} col={p._id}
                      disabled={frozen || !!state} value={state ? "" : m.score ?? ""}
                      onChange={(v) => setPaper(s._id, p._id, { score: v })} />
                    <div className="inline-flex bg-slate-100 rounded-lg p-0.5">
                      {STATES.map(([key, text]) => (
                        <button key={text} disabled={frozen} aria-pressed={state === key} onClick={() => setPaper(s._id, p._id, { state: key })}
                          className={`px-2 py-1 rounded-md text-[11px] font-bold ${state === key ? `bg-white shadow-sm ${STATE_TONE[key]}` : "text-slate-400"}`}>{text}</button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {notes[s._id] || r.comment ? (
              <input value={r.comment || ""} disabled={frozen} placeholder="Comment for the report card"
                onChange={(e) => { setNotes((n) => ({ ...n, [s._id]: true })); change(s._id, () => ({ comment: e.target.value })); }}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
            ) : !locked && (
              <button onClick={() => setNotes((n) => ({ ...n, [s._id]: true }))} className="text-xs font-semibold text-orange-600">+ Add comment</button>
            )}
          </div>
        );
      })}

      {!locked && (
        <div className="sticky bottom-0 bg-white/95 border border-slate-200 rounded-2xl p-3 flex items-center justify-between gap-2">
          <span className={`text-xs font-semibold ${hasInvalid ? "text-red-600" : "text-slate-500"}`}>
            {hasInvalid ? "Fix the marks shown in red" : changes ? `${changes} unsaved` : "All changes saved"}
          </span>
          <button onClick={save} disabled={saving || !changes || hasInvalid}
            className="bg-orange-500 disabled:opacity-50 text-white text-sm font-bold px-5 py-2.5 rounded-xl">
            {saving ? "Saving…" : "Save marks"}
          </button>
        </div>
      )}
    </div>
  );
}
