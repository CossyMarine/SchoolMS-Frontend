// components/admin/exams/ExamBoard.jsx — what needs attention first
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import ExamFormModal from "./ExamFormModal";
import ExamResultsModal from "./ExamResultsModal";
import ExamTimetableEditor from "./ExamTimetableEditor";
import { Chip, Card, Confirm, niceDate } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const TONE = { draft: "bg-slate-100 text-slate-700", open: "bg-orange-100 text-orange-800", approved: "bg-emerald-100 text-emerald-800" };
const Badge = ({ status }) => <span className={`shrink-0 text-xs font-bold capitalize px-2.5 py-1 rounded-lg ${TONE[status]}`}>{status}</span>;
const Bar = ({ value }) => (
  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
    <div className="h-full bg-orange-500" style={{ width: `${value}%` }} />
  </div>
);
const field = "min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:border-orange-500";

function countdown(schedule = []) {
  if (!schedule.length) return "No dates set";
  const dates = schedule.map((s) => s.date).sort();
  const today = new Date().toLocaleDateString("en-CA");
  if (today > dates.at(-1)) return "Sittings finished";
  if (today >= dates[0]) return "In progress";
  const days = Math.round((new Date(dates[0]) - new Date(today)) / 864e5);
  return `Starts in ${days} day${days === 1 ? "" : "s"}`;
}

function summarise(progress) {
  const expected = progress.reduce((t, p) => t + p.expected, 0);
  const complete = progress.reduce((t, p) => t + Math.min(p.complete, p.expected), 0);
  return {
    expected,
    // never show 100% while a single mark is missing
    percent: expected ? Math.floor((complete / expected) * 100) : 0,
    missing: progress.filter((p) => p.complete < p.expected),
  };
}

// mean and pass rate across exams, weighted by the number of results
function averages(exams) {
  const marked = exams.filter((e) => e.stats?.resultsCount > 0);
  const of = (key) => {
    const has = marked.filter((e) => e.stats[key] != null);
    const total = has.reduce((a, e) => a + e.stats.resultsCount, 0);
    return total ? has.reduce((a, e) => a + e.stats[key] * e.stats.resultsCount, 0) / total : null;
  };
  return { mean: of("mean"), pass: of("passRate") };
}

const approveRequest = (exam) => API.post(`/exams/${exam._id}/approve`, {}, { timeout: 60000 });
const approveMessage = (exam) => `Approve "${exam.name}"? Marks will be locked. This can't be undone.`;

// the big card for an exam whose marks are still coming in
function CurrentExam({ exam, onOpen, reload }) {
  const [progress, setProgress] = useState(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    API.get(`/exams/${exam._id}/overview`).then((r) => setProgress(r.data.progress)).catch(fail);
  }, [exam]);

  const { expected, percent, missing } = summarise(progress || []);
  const ready = expected > 0 && !missing.length;

  const approve = async (yes) => {
    setAsking(false);
    if (!yes) return;
    setBusy(true);
    try {
      await approveRequest(exam);
      toast.success("Exam approved");
      await reload();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl bg-[#D9430F] p-4 text-white space-y-3">
      <div>
        <p className="text-sm font-bold">{ready ? "All marks are in" : "Marks in progress"}</p>
        <h3 className="text-2xl font-extrabold">{exam.name}</h3>
        <p className="text-sm">{exam.classes.map((c) => c.name).join(", ")} · {countdown(exam.schedule)}</p>
      </div>

      {!progress && <p className="text-sm">Loading progress…</p>}
      {expected > 0 && (
        <>
          <p className="text-sm font-bold"><span className="text-5xl font-extrabold">{percent}%</span> marks entered</p>
          <div className="h-3 rounded-full bg-black/30 overflow-hidden">
            <div className="h-full bg-white" style={{ width: `${percent}%` }} />
          </div>
        </>
      )}
      {progress && !expected && <p className="text-sm">{exam.stats?.resultsCount || 0} results entered</p>}

      {missing.length > 0 && (
        <div className="rounded-xl bg-[#C2370F] p-3 text-sm space-y-1">
          <p className="font-bold">{missing.length} {missing.length === 1 ? "subject" : "subjects"} still to finish</p>
          {missing.slice(0, 3).map((p) => (
            <p key={`${p.class}-${p.subject}`} className="flex justify-between gap-3">
              <span>{p.subjectName}, {p.className}</span>
              <span className="shrink-0">{p.complete} of {p.expected}</span>
            </p>
          ))}
          {missing.length > 3 && <p>and {missing.length - 3} more</p>}
        </div>
      )}

      <button disabled={busy || !progress}
        onClick={() => (ready ? setAsking(true) : onOpen(missing.length ? "missing" : "progress"))}
        className="w-full min-h-[52px] rounded-xl bg-white text-base font-bold text-brand-dark disabled:opacity-60">
        {busy ? "Saving…" : ready ? "Approve results" : missing.length ? "See what's missing" : "Open exam"}
      </button>
      {ready && (
        <button className="w-full min-h-[40px] text-sm font-bold underline" onClick={() => onOpen("progress")}>
          Check the exam first
        </button>
      )}
      {asking && <div className="text-slate-800"><Confirm message={approveMessage(exam)} onAnswer={approve} /></div>}
    </section>
  );
}

function ExamPage({ exam, startTab, onBack, reload, classes, school }) {
  const [progress, setProgress] = useState([]);
  const [detail, setDetail] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [tab, setTab] = useState(startTab);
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
  const approve = () => act(approveMessage(exam), () => approveRequest(exam));

  const { percent, missing } = summarise(progress);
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
      <button onClick={onBack} className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold">
        <i className="fa-solid fa-arrow-left mr-2" />All exams
      </button>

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
          {exam.status === "approved" && (
            <Chip disabled={busy} onClick={() => {
              const reason = window.prompt("Why are you reopening this exam?");
              if (reason?.trim()) act(`Reopen "${exam.name}"?`, () => API.post(`/exams/${exam._id}/reopen`, { reason }), async () => { await reload(); onBack(); });
            }}>Reopen</Chip>
          )}
          {exam.status !== "approved" && (
            <Chip disabled={busy} onClick={() => act(`Delete "${exam.name}"?`, () => API.delete(`/exams/${exam._id}`), async () => { await reload(); onBack(); })}>Delete</Chip>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map(([label, value]) => (
          <div key={label} className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="text-2xl font-extrabold text-slate-900">{value}</p>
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
            <p className="text-sm text-slate-500">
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
          {!days.length && <p className="text-sm text-slate-500">No sittings scheduled.</p>}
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
  const [open, setOpen] = useState(null); // { id, tab }
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [year, setYear] = useState("all");
  const [term, setTerm] = useState("all");

  const load = useCallback(async () => {
    try {
      const [e, c, s] = await Promise.all([API.get("/exams"), API.get("/classes"), API.get("/school-config")]);
      setData({ exams: e.data.exams, classes: c.data.classes, school: s.data.school });
    } catch (err) {
      fail(err);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (!data.exams) return <p className="text-sm text-slate-500">Loading…</p>;

  const chosen = data.exams.find((e) => e._id === open?.id);
  if (chosen) return (
    <ExamPage exam={chosen} startTab={open.tab} classes={data.classes} school={data.school}
      reload={load} onBack={() => setOpen(null)} />
  );

  const noYears = data.school && !(data.school.academicYears || []).length;
  const years = [...new Set(data.exams.map((e) => e.academicYear))].sort().reverse();
  const terms = [...new Set(data.exams.filter((e) => year === "all" || e.academicYear === year).map((e) => e.term))].sort();

  const q = search.trim().toLowerCase();
  const matched = data.exams.filter((e) =>
    (year === "all" || e.academicYear === year) &&
    (term === "all" || e.term === term) &&
    (!q || e.name.toLowerCase().includes(q) || e.classes.some((c) => c.name.toLowerCase().includes(q))));
  const { mean, pass } = averages(matched);

  const current = data.exams.filter((e) => e.status === "open");
  const others = matched.filter((e) => e.status !== "open");
  const shown = others.filter((e) => status === "all" || e.status === status);

  return (
    <div className="space-y-4 max-w-3xl">
      {noYears && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          No academic year is set up yet. Add one under <b>Settings → Academic calendar</b> before creating exams.
        </p>
      )}

      {!data.exams.length && (
        <Card title="No exams here yet"><Chip on onClick={onCreate}>+ Create exam</Chip></Card>
      )}

      {current.map((e) => (
        <CurrentExam key={e._id} exam={e} reload={load} onOpen={(tab) => setOpen({ id: e._id, tab })} />
      ))}

      {data.exams.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <input className={`${field} col-span-2`} type="search" placeholder="Search exam or class"
              value={search} onChange={(e) => setSearch(e.target.value)} />
            <select aria-label="Year" className={field} value={year}
              onChange={(e) => { setYear(e.target.value); setTerm("all"); }}>
              <option value="all">All years</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select aria-label="Term" className={field} value={term} onChange={(e) => setTerm(e.target.value)}>
              <option value="all">All terms</option>
              {terms.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-brand-dark p-4 text-white">
              <p className="text-xs font-bold">Mean score</p>
              <p className="text-3xl font-extrabold">{mean === null ? "—" : `${mean.toFixed(1)}%`}</p>
            </div>
            <div className="rounded-2xl bg-brand-dark p-4 text-white">
              <p className="text-xs font-bold">Pass rate</p>
              <p className="text-3xl font-extrabold">{pass === null ? "—" : `${Math.round(pass)}%`}</p>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-base font-extrabold text-brand-dark">{current.length ? "Other exams" : "Exams"}</h3>
            <div className="flex flex-wrap gap-2">
              {["all", "draft", "approved"].map((s) => (
                <Chip key={s} on={status === s} onClick={() => setStatus(s)}>{s[0].toUpperCase() + s.slice(1)}</Chip>
              ))}
            </div>
            {!shown.length && <p className="text-sm text-slate-500">No exams match.</p>}
            {shown.map((e) => (
              <button key={e._id} onClick={() => setOpen({ id: e._id, tab: "progress" })}
                className="w-full min-h-[72px] flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left">
                <span className="min-w-0">
                  <span className="block font-bold text-slate-900">{e.name}</span>
                  <span className="block text-sm text-slate-500">
                    {e.term} · {e.academicYear} ·{" "}
                    {e.status === "approved"
                      ? e.stats?.mean != null ? `Mean ${e.stats.mean}%` : "No results"
                      : countdown(e.schedule)}
                  </span>
                </span>
                <Badge status={e.status} />
              </button>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
