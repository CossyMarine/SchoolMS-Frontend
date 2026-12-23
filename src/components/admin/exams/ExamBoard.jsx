import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import ExamFormModal from "./ExamFormModal";
import ExamResultsModal from "./ExamResultsModal";
import ExamTimetableEditor from "./ExamTimetableEditor";
import { Chip, Card, Confirm, niceDate } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const TONE = { draft: "bg-slate-100 text-slate-600", open: "bg-orange-100 text-orange-700", approved: "bg-emerald-100 text-emerald-700" };
const Badge = ({ status }) => <span className={`text-[11px] font-bold uppercase px-2 py-1 rounded-full ${TONE[status]}`}>{status}</span>;
const Bar = ({ value }) => (
  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
    <div className="h-full bg-orange-500" style={{ width: `${value}%` }} />
  </div>
);

function countdown(schedule = []) {
  if (!schedule.length) return "No dates set";
  const dates = schedule.map((s) => s.date).sort();
  const today = new Date().toLocaleDateString("en-CA");
  if (today > dates.at(-1)) return "Sittings finished";
  if (today >= dates[0]) return "In progress";
  const days = Math.round((new Date(dates[0]) - new Date(today)) / 864e5);
  return `Starts in ${days} day${days === 1 ? "" : "s"}`;
}

function ExamPage({ exam, onBack, reload, classes, school }) {
  const [progress, setProgress] = useState([]);
  const [detail, setDetail] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [tab, setTab] = useState("progress");
  const [editing, setEditing] = useState(false);
  const [timing, setTiming] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [question, setQuestion] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    API.get(`/exams/${exam._id}/overview`).then((r) => { setProgress(r.data.progress); setDetail(r.data.exam); }).catch(fail);
    API.get(`/exams/${exam._id}/schedule`).then((r) => setSchedule(r.data.schedule)).catch(fail);
  }, [exam]);

  const ask = (message) => new Promise((resolve) => setQuestion({ message, resolve }));
  const answer = (yes) => { question.resolve(yes); setQuestion(null); };

  const act = async (message, request, after = reload) => {
    if (!(await ask(message))) return false;
    setBusy(true);
    try {
      await request();
      await after();
      return true;
    } catch (err) {
      fail(err);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const approve = () => act(
    `Approve "${exam.name}"? Marks will be locked. This can't be undone.`,
    () => API.post(`/exams/${exam._id}/approve`, {}, { timeout: 60000 })
  );

  const expected = progress.reduce((t, p) => t + p.expected, 0);
  const complete = progress.reduce((t, p) => t + Math.min(p.complete, p.expected), 0);
  const percent = expected ? Math.round((complete / expected) * 100) : 0;
  const missing = progress.filter((p) => p.complete < p.expected);
  const sittings = schedule || [];
  const days = [...new Set(sittings.map((s) => s.date))];
  const stats = [
    ["Marks entered", `${percent}%`],
    ["Subjects to finish", missing.length],
    ["Incomplete results", progress.reduce((t, p) => t + p.incomplete, 0)],
    ["Timetable", countdown(sittings)],
  ];

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="text-xs font-semibold text-orange-600">← All exams</button>

      <Card title={exam.name} hint={`${exam.term} · ${exam.academicYear} · ${exam.classes.map((c) => c.name).join(", ")}`}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge status={exam.status} />
          {exam.components.map((c) => <span key={c._id} className="text-xs text-slate-500">{c.name} {c.weight}%</span>)}
          <span className="flex-1" />
          <Chip onClick={() => setViewing(true)}>View results</Chip>
          {exam.status !== "approved" && <Chip onClick={() => setEditing(true)}>Edit</Chip>}
          {exam.status === "draft" && (
            <Chip on disabled={busy} onClick={() => act("Publish this exam?", () => API.post(`/exams/${exam._id}/publish`))}>Publish</Chip>
          )}
          {exam.status === "open" && <Chip on disabled={busy} onClick={approve}>Approve</Chip>}
          {exam.status !== "approved" && (
            <Chip disabled={busy} onClick={() => act(`Delete "${exam.name}"?`, () => API.delete(`/exams/${exam._id}`), async () => { await reload(); onBack(); })}>Delete</Chip>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map(([label, value]) => (
          <div key={label} className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="text-xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {[["progress", "Progress"], ["missing", `Missing marks (${missing.length})`], ["timetable", "Timetable"]].map(([key, label]) => (
          <Chip key={key} on={tab === key} onClick={() => { setTab(key); setTiming(false); }}>{label}</Chip>
        ))}
      </div>

      {tab !== "timetable" && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {(tab === "missing" ? missing : progress).map((p) => (
            <div key={`${p.class}-${p.subject}`} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="flex justify-between gap-2">
                <p className="font-bold text-sm">{p.subjectName}</p>
                <p className="text-xs text-slate-500">{p.className}</p>
              </div>
              <Bar value={p.expected ? Math.min(100, (p.complete / p.expected) * 100) : 0} />
              <p className="text-xs text-slate-500">
                {p.complete} of {p.expected} complete
                {p.incomplete > 0 && <span className="text-red-600"> · {p.incomplete} incomplete</span>}
              </p>
              <p className="text-xs font-semibold text-slate-700">{p.teachers.join(", ") || "No teacher assigned"}</p>
            </div>
          ))}
          {!(tab === "missing" ? missing : progress).length && (
            <p className="text-sm text-slate-400">
              {tab === "missing" && progress.length ? "No marks are missing." : "No subject details for this exam. Exams created the old way don't have them."}
            </p>
          )}
        </div>
      )}

      {tab === "timetable" && timing && (
        <ExamTimetableEditor
          exam={detail}
          schedule={sittings}
          onClose={() => setTiming(false)}
          onSaved={() => { setTiming(false); reload(); }}
        />
      )}

      {tab === "timetable" && !timing && (
        <div className="space-y-3">
          {exam.status !== "approved" && detail && schedule && <Chip on onClick={() => setTiming(true)}>Edit timetable</Chip>}
          {!days.length && <p className="text-sm text-slate-400">No sittings scheduled.</p>}
          {days.map((d) => (
            <Card key={d} title={niceDate(d)}>
              {sittings.filter((s) => s.date === d).map((s) => (
                <div key={s._id} className="flex gap-4 text-xs border-t border-slate-100 pt-3">
                  <p className="font-bold w-14">{s.start}</p>
                  <div>
                    <p className="font-bold">{s.subjectName} {s.paperName}</p>
                    <p className="text-slate-500">
                      {[s.classes.map((c) => c.name).join(", "), `${s.duration} min`, s.venue, s.invigilator?.user?.fullName].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </div>
              ))}
            </Card>
          ))}
        </div>
      )}

      {editing && <ExamFormModal exam={exam} classes={classes} school={school} onClose={() => setEditing(false)} onSaved={reload} />}
      {viewing && (
        <ExamResultsModal examId={exam._id} onClose={() => setViewing(false)} onApprove={async () => { if (await approve()) setViewing(false); }} />
      )}
      {question && <Confirm message={question.message} onAnswer={answer} />}
    </div>
  );
}

export default function ExamBoard({ onCreate }) {
  const [data, setData] = useState({ exams: null, classes: [], school: null });
  const [openId, setOpenId] = useState("");
  const [status, setStatus] = useState("all");

  const load = useCallback(async () => {
    try {
      const [e, c, s] = await Promise.all([API.get("/exams"), API.get("/classes"), API.get("/school-config")]);
      setData({ exams: e.data.exams, classes: c.data.classes, school: s.data.school });
    } catch (err) {
      fail(err);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!data.exams) return <p className="text-sm text-slate-400">Loading…</p>;

  const open = data.exams.find((e) => e._id === openId);
  if (open) return <ExamPage exam={open} classes={data.classes} school={data.school} reload={load} onBack={() => setOpenId("")} />;

  const shown = data.exams.filter((e) => status === "all" || e.status === status);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {["all", "draft", "open", "approved"].map((s) => (
          <Chip key={s} on={status === s} onClick={() => setStatus(s)}>{s[0].toUpperCase() + s.slice(1)}</Chip>
        ))}
      </div>
      {!shown.length && (
        <Card title="No exams here yet"><Chip on onClick={onCreate}>+ Create exam</Chip></Card>
      )}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {shown.map((e) => (
          <button key={e._id} onClick={() => setOpenId(e._id)} className="text-left bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3 hover:border-orange-400 transition">
            <div className="flex justify-between gap-2">
              <h3 className="font-bold text-slate-900">{e.name}</h3>
              <Badge status={e.status} />
            </div>
            <p className="text-xs text-slate-500">{e.term} · {e.academicYear}</p>
            <p className="text-xs text-slate-700">{e.classes.map((c) => c.name).join(", ")}</p>
            <div className="flex justify-between text-xs border-t border-slate-100 pt-3">
              <span className="font-semibold text-orange-600">{countdown(e.schedule)}</span>
              <span className="text-slate-500">{e.stats?.resultsCount || 0} results{e.stats?.mean != null && ` · mean ${e.stats.mean}%`}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
