import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card, TeacherPick } from "./examKit";

const STEPS = ["Details", "Subjects", "Timetable", "Review"];
const input = "border border-slate-200 rounded-lg px-3 py-2 text-xs w-full";
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const flip = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default function NewExam({ onDone }) {
  const [step, setStep] = useState(0);
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [form, setForm] = useState({ name: "", academicYear: "", term: "", classes: [], preset: "cat_end", catWeight: 30 });
  const [plan, setPlan] = useState(null);
  const [offSubjects, setOffSubjects] = useState([]);
  const [offPapers, setOffPapers] = useState([]);
  const [times, setTimes] = useState({});
  const [split, setSplit] = useState([]);
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    API.get("/classes").then((r) => setClasses(r.data.classes)).catch(fail);
    API.get("/teachers").then((r) => setTeachers(r.data.teachers)).catch(fail);
    API.get("/school-config").then((r) => {
      const list = r.data.school.academicYears || [];
      const year = list.find((y) => y.isCurrent);
      setYears(list);
      set({ academicYear: year?.year || "", term: year?.terms.find((t) => t.isCurrent)?.name || "" });
    }).catch(fail);
  }, []);

  useEffect(() => {
    setPlan(null);
    if (!form.classes.length || !form.academicYear) return;
    let alive = true;
    API.get("/exams/plan-data", { params: { classIds: form.classes.join(","), academicYear: form.academicYear } })
      .then((r) => alive && setPlan(r.data))
      .catch(fail);
    return () => { alive = false; };
  }, [form.classes, form.academicYear]);

  const subjects = (plan?.subjects || []).filter((s) => !offSubjects.includes(`${s.class}|${s.subject}`));
  const setupOf = (s) => plan.setups.find((x) => x.class === s.class && x.subject === s.subject);

  // one timetable row per paper, shared by classes unless split
  const groups = {};
  subjects.forEach((s) => {
    const papers = setupOf(s)?.papers.filter((p) => !offPapers.includes(p._id)) || [{ _id: "", name: "" }];
    papers.forEach((p) => {
      const key = `${s.subject}|${p._id}`;
      groups[key] ||= { key, subject: s.subject, paperId: p._id, title: `${s.subjectName} ${p.name}`, classes: [] };
      groups[key].classes.push({ id: s.class, name: s.className });
    });
  });
  const rows = Object.values(groups).flatMap((g) =>
    split.includes(g.key) ? g.classes.map((c) => ({ ...g, id: `${g.key}|${c.id}`, classes: [c] })) : [{ ...g, id: g.key }]
  );
  const timed = rows.filter((r) => times[r.id]?.date && times[r.id]?.start);
  const setTime = (id, patch) => setTimes((t) => ({ ...t, [id]: { duration: 120, ...t[id], ...patch } }));

  const ready = [
    form.name.trim() && form.term && form.classes.length && plan && !plan.problems.length,
    subjects.length > 0,
    true,
  ];

  const submit = async (publish) => {
    setBusy(true);
    try {
      let exam = created;
      if (!exam) {
        const res = await API.post("/exams/plan", {
          ...form,
          excludeSubjects: offSubjects.map((k) => ({ class: k.split("|")[0], subject: k.split("|")[1] })),
          excludePapers: offPapers,
          publish: false,
        });
        exam = res.data.exam;
        setCreated(exam);
      }
      await API.put(`/exams/${exam._id}/schedule`, {
        schedule: timed.map((r) => ({
          classes: r.classes.map((c) => c.id), subject: r.subject, paperId: r.paperId,
          duration: 120, ...times[r.id],
        })),
      });
      if (publish) await API.post(`/exams/${exam._id}/publish`);
      toast.success(publish ? "Exam published" : "Draft saved");
      onDone();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const year = years.find((y) => y.year === form.academicYear);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-2">
        {STEPS.map((label, i) => (
          <button key={label} disabled={i > step || (created && i < 2)} onClick={() => setStep(i)} className="text-left">
            <span className={`block h-1.5 rounded-full ${i <= step ? "bg-orange-500" : "bg-slate-200"}`} />
            <span className={`text-xs font-semibold ${i === step ? "text-orange-600" : "text-slate-400"}`}>{i + 1}. {label}</span>
          </button>
        ))}
      </div>

      {step === 0 && (
        <>
          <Card title="Name the exam">
            <input className={input} value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. End of Term Exam" />
          </Card>
          <Card title="When" hint="Filled in from your academic calendar.">
            <div className="flex flex-wrap gap-2">
              {years.map((y) => <Chip key={y.year} on={y.year === form.academicYear} onClick={() => set({ academicYear: y.year, term: y.terms[0]?.name || "" })}>{y.year}</Chip>)}
            </div>
            <div className="flex flex-wrap gap-2">
              {year?.terms.map((t) => <Chip key={t.name} on={t.name === form.term} onClick={() => set({ term: t.name })}>{t.name}</Chip>)}
            </div>
          </Card>
          <Card title="Who is sitting">
            <div className="flex flex-wrap gap-2">
              {classes.map((c) => <Chip key={c._id} on={form.classes.includes(c._id)} onClick={() => set({ classes: flip(form.classes, c._id) })}>{c.name}</Chip>)}
            </div>
            {plan?.problems.map((p) => <p key={p} className="text-xs text-red-600">{p}. Fix this before continuing.</p>)}
          </Card>
          <Card title="How the final mark is made up">
            <div className="flex flex-wrap gap-2">
              <Chip on={form.preset === "end"} onClick={() => set({ preset: "end" })}>End Term only</Chip>
              <Chip on={form.preset === "cat_end"} onClick={() => set({ preset: "cat_end" })}>CAT + End Term</Chip>
            </div>
            {form.preset === "cat_end" && (
              <div className="flex flex-wrap gap-2">
                {[20, 30, 40].map((w) => <Chip key={w} on={form.catWeight === w} onClick={() => set({ catWeight: w })}>CAT {w}% · End Term {100 - w}%</Chip>)}
              </div>
            )}
          </Card>
        </>
      )}

      {step === 1 && form.classes.map((id) => (
        <Card key={id} title={classes.find((c) => c._id === id)?.name} hint="Tap a subject or paper to leave it out.">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {plan.subjects.filter((s) => s.class === id).map((s) => {
              const key = `${s.class}|${s.subject}`;
              const off = offSubjects.includes(key);
              return (
                <div key={key} className={`rounded-xl border p-3 space-y-2 ${off ? "border-slate-200 opacity-50" : "border-orange-300 bg-orange-50/40"}`}>
                  <button type="button" onClick={() => setOffSubjects(flip(offSubjects, key))} className="w-full text-left font-bold text-sm">
                    {off ? "○" : "✓"} {s.subjectName}
                  </button>
                  <div className="flex flex-wrap gap-1">
                    {setupOf(s)?.papers.map((p) => (
                      <Chip key={p._id} disabled={off} on={!off && !offPapers.includes(p._id)} onClick={() => setOffPapers(flip(offPapers, p._id))}>
                        {p.name} /{p.maxScore}
                      </Chip>
                    )) || <span className="text-xs text-slate-500">Single mark, no papers set</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ))}

      {step === 2 && (
        <div className="space-y-3">
          <p className="text-xs text-slate-500">Leave a row empty if it has no date yet.</p>
          {rows.map((r) => (
            <Card key={r.id} title={r.title} hint={r.classes.map((c) => c.name).join(", ")}>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <input type="date" className={input} value={times[r.id]?.date || ""} onChange={(e) => setTime(r.id, { date: e.target.value })} />
                <input type="time" className={input} value={times[r.id]?.start || ""} onChange={(e) => setTime(r.id, { start: e.target.value })} />
                <input className={input} placeholder="Venue" value={times[r.id]?.venue || ""} onChange={(e) => setTime(r.id, { venue: e.target.value })} />
                <TeacherPick teachers={teachers} value={times[r.id]?.invigilator} onChange={(v) => setTime(r.id, { invigilator: v })} />
              </div>
              <div className="flex flex-wrap gap-2">
                {[60, 90, 120, 150, 180].map((d) => <Chip key={d} on={(times[r.id]?.duration || 120) === d} onClick={() => setTime(r.id, { duration: d })}>{d} min</Chip>)}
                {(groups[r.key].classes.length > 1) && (
                  <button type="button" onClick={() => setSplit(flip(split, r.key))} className="text-xs font-semibold text-orange-600">
                    {split.includes(r.key) ? "Same time for all classes" : "Different time per class"}
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {step === 3 && (
        <Card title={form.name} hint={`${form.term} · ${form.academicYear}`}>
          <div className="grid grid-cols-3 gap-3 text-center">
            {[["Classes", form.classes.length], ["Subjects", new Set(subjects.map((s) => s.subject)).size], ["Papers timed", `${timed.length}/${rows.length}`]].map(([label, value]) => (
              <div key={label} className="bg-slate-50 rounded-xl p-3">
                <p className="text-xl font-bold">{value}</p>
                <p className="text-xs text-slate-500">{label}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex justify-between gap-2">
        <Chip disabled={!step || (created && step === 2)} onClick={() => setStep(step - 1)}>Back</Chip>
        {step < 3 ? (
          <Chip on disabled={!ready[step]} onClick={() => setStep(step + 1)}>Continue</Chip>
        ) : (
          <div className="flex gap-2">
            <Chip disabled={busy} onClick={() => submit(false)}>Save draft</Chip>
            <Chip on disabled={busy} onClick={() => submit(true)}>Publish exam</Chip>
          </div>
        )}
      </div>
    </div>
  );
}
