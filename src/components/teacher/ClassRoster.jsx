import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import ExportPreview from "../ExportPreview";
import { Chip } from "../admin/exams/examKit";

const r1 = (n) => Math.round(n * 10) / 10;
const avg = (list) => (list.length ? r1(list.reduce((a, b) => a + b, 0) / list.length) : null);
const pct = (v) => (v === null ? "—" : `${v}%`);

/** learners, marks and figures for one assignment and exam */
async function load(a, classTeacherOf, examId) {
  const classId = a.class._id;
  const [roster, examRes] = await Promise.all([
    API.get("/students/roster", { params: { classId, stream: a.stream || undefined } }),
    API.get("/exams", { params: { classId } }),
  ]);
  const exams = examRes.data.exams.filter((e) => e.status !== "draft");
  const exam = exams.find((e) => e._id === examId) || exams[0] || null;
  const results = exam ? (await API.get(`/exams/${exam._id}/class/${classId}`)).data.results : [];
  const mine = new Map(results.filter((r) => r.subject?._id === a.subject?._id).map((r) => [r.student?._id, r]));
  const rows = roster.data.students.map((s) => {
    const result = mine.get(s._id);
    const done = result && result.status !== "incomplete" && result.scores.length === exam.components.length;
    return { ...s, name: `${s.firstName} ${s.lastName}`, result, total: done ? result.totalPercentage : null };
  });
  const ranked = rows.filter((s) => s.total !== null).sort((x, y) => y.total - x.total);
  ranked.forEach((s, i) => { s.position = i && s.total === ranked[i - 1].total ? ranked[i - 1].position : i + 1; });
  const policies = exam?.gradings?.filter((g) => g.class === classId) || [];
  const passMark = (policies.find((g) => g.subject === a.subject?._id) || policies.find((g) => !g.subject))?.passMark ?? 50;
  return {
    exams, exam, rows,
    mean: avg(ranked.map((s) => s.total)),
    pass: ranked.length ? Math.round((ranked.filter((s) => s.total >= passMark).length / ranked.length) * 100) : null,
    pending: exam ? rows.length - ranked.length : 0,
    top: ranked[0]?.name,
    low: ranked.length > 1 ? ranked[ranked.length - 1].name : null,
    own: classTeacherOf?.class?._id === classId && (!classTeacherOf.stream || classTeacherOf.stream === a.stream),
  };
}

export default function ClassRoster({ assignments, classTeacherOf, initialIndex = 0 }) {
  const [idx, setIdx] = useState(initialIndex);
  const [cards, setCards] = useState([]);
  const [examId, setExamId] = useState("");
  const [data, setData] = useState(null);
  const [slots, setSlots] = useState([]);
  const [q, setQ] = useState("");
  const a = assignments[idx];

  useEffect(() => {
    let alive = true;
    Promise.all(assignments.map((x) => (x.class ? load(x, classTeacherOf) : null)))
      .then((list) => alive && setCards(list))
      .catch(() => alive && toast.error("Couldn't load your class figures"));
    API.get("/timetable/mine").then((r) => alive && setSlots(r.data.slots)).catch(() => {});
    return () => { alive = false; };
  }, [assignments, classTeacherOf]);

  useEffect(() => {
    if (!a?.class) return;
    let alive = true;
    setData(null);
    load(a, classTeacherOf, examId)
      .then((d) => alive && setData(d))
      .catch(() => alive && toast.error("Couldn't load the class list"));
    return () => { alive = false; };
  }, [a, classTeacherOf, examId]);

  if (!assignments.length) return <p className="text-sm text-slate-400">No classes assigned yet.</p>;

  const lessons = (x) => slots.filter((s) => s.class?._id === x.class?._id && s.subject?._id === x.subject?._id && (!x.stream || s.stream === x.stream)).length;
  const comps = data?.exam?.components || [];
  const score = (s, c) => s.result?.scores.find((y) => y.componentId === c._id)?.score ?? "—";
  const status = (s) => (s.result?.paperScores?.some((p) => p.state === "absent") ? "Absent" : "Pending");
  const gap = (s) => (s.total === null || data.mean === null ? null : r1(s.total - data.mean));
  const rows = (data?.rows || [])
    .filter((s) => `${s.name} ${s.admissionNumber}`.toLowerCase().includes(q.toLowerCase()))
    .sort((x, y) => (x.position ?? 9999) - (y.position ?? 9999));

  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        {assignments.map((x, i) => {
          const c = cards[i];
          return (
            <button key={i} onClick={() => { setIdx(i); setExamId(""); setQ(""); }}
              className={`text-left bg-white rounded-2xl border p-5 ${i === idx ? "border-orange-400 ring-2 ring-orange-100" : "border-slate-200"}`}>
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h3 className="font-bold">{x.class?.name} {x.stream}</h3>
                  <p className="text-xs text-slate-500">{x.subject?.name} · {lessons(x)} lessons a week</p>
                </div>
                {c?.own && <span className="text-[10px] font-bold bg-slate-800 text-white rounded-full px-2 py-0.5">Your class</span>}
              </div>
              <div className="grid grid-cols-4 gap-2 text-center mt-4">
                {[["Learners", c?.rows.length ?? "…"], ["Mean", c ? pct(c.mean) : "…"], ["Pass", c ? pct(c.pass) : "…"], ["Pending", c?.pending ?? "…"]].map(([label, value]) => (
                  <div key={label}>
                    <p className={`text-lg font-bold ${label === "Pending" && c?.pending ? "text-red-600" : ""}`}>{value}</p>
                    <p className="text-[10px] uppercase text-slate-500">{label}</p>
                  </div>
                ))}
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full mt-4">
                <div className="h-1.5 rounded-full bg-orange-400" style={{ width: `${c?.mean || 0}%` }} />
              </div>
              <p className="text-[11px] text-slate-500 mt-2">
                {c?.exam ? c.exam.name : "No exam yet"}
                {c?.top && <> · Top: <b>{c.top}</b></>}
                {c?.low && <> · Needs help: <b>{c.low}</b></>}
              </p>
            </button>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-4 space-y-3">
          <div>
            <h3 className="font-bold text-sm">{a?.class?.name} {a?.stream} · {a?.subject?.name}</h3>
            <p className="text-xs text-slate-500">{data ? `${data.rows.length} learners · class mean ${pct(data.mean)}` : "Loading…"}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {data?.exams.map((e) => <Chip key={e._id} on={e._id === data.exam?._id} onClick={() => setExamId(e._id)}>{e.name} · {e.term}</Chip>)}
          </div>
          <div className="flex flex-wrap gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or adm no" className="flex-1 min-w-[10rem] border border-slate-300 rounded-lg px-3 py-2 text-xs" />
            <ExportPreview
              title={`${a?.class?.name || ""} ${a?.stream || ""} ${a?.subject?.name || ""} ${data?.exam?.name || "class list"}`.replace(/\s+/g, " ")}
              year={data?.exam?.academicYear}
              columns={["Position", "Adm No", "Student Name", ...comps.map((c) => c.name), "Total", "Grade"]}
              rows={rows.map((s) => [s.position ?? "—", s.admissionNumber, s.name, ...comps.map((c) => score(s, c)),
                s.total ?? (data.exam ? status(s) : "—"), s.total === null ? "—" : s.result.grade])}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>{["#", "Student", ...comps.map((c) => c.name), "Total", "Grade", "vs. avg"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((s) => (
                <tr key={s._id}>
                  <td className="px-4 py-2.5 text-slate-400">{s.position ?? "—"}</td>
                  <td className="px-4 py-2.5"><b>{s.name}</b><span className="block text-slate-400">{s.admissionNumber}</span></td>
                  {comps.map((c) => <td key={c._id} className="px-4 py-2.5">{score(s, c)}</td>)}
                  <td className="px-4 py-2.5 font-bold">{s.total === null ? <span className="text-red-500">{status(s)}</span> : `${s.total}%`}</td>
                  <td className="px-4 py-2.5">{s.total === null ? "—" : <span className="bg-orange-50 text-orange-700 font-bold rounded px-2 py-0.5">{s.result.grade}</span>}</td>
                  <td className={`px-4 py-2.5 font-semibold ${gap(s) === null ? "" : gap(s) >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                    {gap(s) === null ? "—" : `${gap(s) > 0 ? "+" : ""}${gap(s)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
