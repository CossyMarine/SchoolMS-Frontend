import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const BLANK = { excluded: [], weights: [], classPosition: true, streamPosition: true, genderPosition: false, subjectPosition: true };
const OVERALL = { method: "mean", policy: "", bestN: "", minSubjects: "", compulsory: [] };
const RANKING = {
  method: "competition",
  include: { incomplete: false, absent: false, exempt: true, retake: true },
  excludedStudents: [], groups: [], level: false, school: false,
};
const METHODS = [
  ["mean", "Average %", "Weighted average of subject percentages"],
  ["total", "Total marks", "Weighted sum of subject marks"],
  ["points", "Total points", "Sum of subject points (weights do not apply)"],
  ["meanPoints", "Average points", "Weighted average of subject points"],
  ["competency", "Competency level", "The level the learner reaches most often, no percentage"],
  ["none", "No overall result", "Report subjects only"],
];
const TIES = [["competition", "1, 1, 3"], ["dense", "1, 1, 2"], ["ordinal", "1, 2, 3 (by name)"]];
const INCLUDE = [
  ["incomplete", "Rank incomplete results", "Learners with missing marks"],
  ["absent", "Rank absent learners", "Learners absent from a subject"],
  ["exempt", "Rank exempted learners", "Learners excused from a subject"],
  ["retake", "Rank retaken results", "Results that include a retake"],
];
const input = "border border-slate-200 rounded-lg px-3 py-2 text-sm w-full";

const withDefaults = (rule) => ({
  ...BLANK, ...rule,
  overall: { ...OVERALL, ...rule?.overall },
  ranking: { ...RANKING, ...rule?.ranking, include: { ...RANKING.include, ...rule?.ranking?.include } },
});
const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
const nameOf = (s) => `${s.firstName} ${s.lastName}`;

const Toggle = ({ on, label, help, onClick }) => (
  <button type="button" role="switch" aria-checked={!!on} onClick={onClick}
    className="w-full flex items-center justify-between gap-3 text-left border border-slate-200 rounded-xl p-3">
    <span><b className="block text-sm">{label}</b><span className="text-xs text-slate-500">{help}</span></span>
    <span className={`shrink-0 w-11 h-6 rounded-full p-0.5 ${on ? "bg-orange-500" : "bg-slate-300"}`}>
      <span className={`block w-5 h-5 bg-white rounded-full transition ${on ? "translate-x-5" : ""}`} />
    </span>
  </button>
);

function StudentPicker({ students, value, onChange, label }) {
  const [q, setQ] = useState("");
  const matches = q
    ? students.filter((s) => !value.includes(s._id) && `${nameOf(s)} ${s.admissionNumber}`.toLowerCase().includes(q.toLowerCase())).slice(0, 6)
    : [];
  return (
    <div className="space-y-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or admission number" aria-label={label} className={input} />
      <div className="flex flex-wrap gap-1">
        {matches.map((s) => <Chip key={s._id} onClick={() => { onChange([...value, s._id]); setQ(""); }}>+ {nameOf(s)}</Chip>)}
        {value.map((id) => {
          const s = students.find((x) => x._id === id);
          return <Chip key={id} on onClick={() => onChange(toggle(value, id))}>{s ? nameOf(s) : "Learner outside this list"} ✕</Chip>;
        })}
      </div>
    </div>
  );
}

function Preview({ year, classId, rule, subjects }) {
  const [marks, setMarks] = useState({});
  const [result, setResult] = useState(null);
  const ruleKey = JSON.stringify(rule);
  useEffect(() => { setResult(null); }, [year, classId, ruleKey, marks]);
  if (!classId) return <p className="text-xs text-slate-500">Choose a class above to try these rules.</p>;

  const run = () => {
    const entered = subjects.filter((s) => marks[s._id] !== undefined && marks[s._id] !== "");
    if (!entered.length) return toast.error("Enter at least one sample score");
    API.post("/result-rules/preview", {
      academicYear: year, classId, rule,
      students: [{ name: "Sample", subjects: entered.map((s) => ({ subject: s._id, percentage: Number(marks[s._id]) })) }],
    }).then((r) => setResult(r.data.students[0])).catch(fail);
  };
  const o = result?.overall;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {subjects.map((s) => (
          <label key={s._id} className="text-xs font-semibold text-slate-600">
            {s.name} %
            <input type="number" min="0" max="100" value={marks[s._id] ?? ""} onChange={(e) => setMarks({ ...marks, [s._id]: e.target.value })} className={input} />
          </label>
        ))}
      </div>
      <Chip onClick={run}>Preview result</Chip>
      {result && (
        <div className="text-sm bg-slate-50 rounded-xl p-3 space-y-1">
          {result.subjects.map((s) => (
            <p key={s.subject}>{subjects.find((x) => x._id === s.subject)?.name}: {s.grade || "no grade"}{s.points !== null && `, ${s.points} points`}</p>
          ))}
          <p className="font-bold pt-1">
            {[
              o.mean !== null && `Average ${o.mean}%`,
              o.total !== null && `Total ${o.total} of ${o.totalOutOf}`,
              o.totalPoints !== null && `${o.totalPoints} points`,
              o.meanPoints !== null && `${o.meanPoints} average points`,
              o.grade && `Overall ${o.grade}`,
              o.descriptor,
            ].filter(Boolean).join(", ") || "No overall result"}
          </p>
        </div>
      )}
    </div>
  );
}
const POSITIONS = [
  ["classPosition", "Class position", "Rank within the whole class"],
  ["streamPosition", "Stream position", "Rank within the learner’s stream"],
  ["genderPosition", "Gender position", "Rank among learners of the same gender"],
  ["subjectPosition", "Subject positions", "Rank in each subject"],
];

export default function ResultRules() {
  const [years, setYears] = useState([]);
  const [year, setYear] = useState("");
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [rules, setRules] = useState([]);
  const [classId, setClassId] = useState("");
  const [form, setForm] = useState(() => withDefaults());
  const [busy, setBusy] = useState(false);
  const [policies, setPolicies] = useState(null); // null until loaded
  const [students, setStudents] = useState([]);

  useEffect(() => {
    API.get("/school-config").then((r) => {
      const list = r.data.school.academicYears || [];
      setYears(list);
      setYear(list.find((y) => y.isCurrent)?.year || list[0]?.year || "");
    }).catch(fail);
    API.get("/classes").then((r) => setClasses(r.data.classes)).catch(fail);
    API.get("/subjects").then((r) => setSubjects(r.data.subjects)).catch(fail);
    API.get("/exams/config", { params: { kind: "grading" } })
      .then((r) => setPolicies(r.data.items.filter((p) => p.purpose === "overall" && p.status === "active"))).catch(fail);
  }, []);

  useEffect(() => {
    let alive = true;
    setStudents([]);
    API.get("/students", { params: { status: "active", ...(classId && { classId }) } })
      .then((r) => alive && setStudents(r.data.students)).catch(fail);
    return () => { alive = false; };
  }, [classId]);

  const load = () => year && API.get("/result-rules", { params: { academicYear: year } }).then((r) => setRules(r.data.rules)).catch(fail);
  useEffect(() => { setRules([]); load(); }, [year]);

  const own = rules.find((r) => (r.class || "") === classId);
  const fallback = rules.find((r) => !r.class);
  useEffect(() => { setForm(withDefaults(own || fallback)); }, [rules, classId]);

  const toggleSubject = (id) => setForm((f) => ({
    ...f, excluded: f.excluded.includes(id) ? f.excluded.filter((x) => x !== id) : [...f.excluded, id],
  }));
  const weightOf = (id) => form.weights.find((w) => w.subject === id)?.weight ?? "";
  const setWeight = (id, value) => setForm((f) => ({
    ...f,
    weights: [...f.weights.filter((w) => w.subject !== id), ...(value === "" ? [] : [{ subject: id, weight: Number(value) }])],
  }));

  const { overall, ranking } = form;
  const setOverall = (patch) => setForm((f) => ({ ...f, overall: { ...f.overall, ...patch } }));
  const setRanking = (patch) => setForm((f) => ({ ...f, ranking: { ...f.ranking, ...patch } }));
  const setGroup = (i, patch) => setRanking({ groups: ranking.groups.map((g, n) => (n === i ? { ...g, ...patch } : g)) });
  const numeric = !["competency", "none"].includes(overall.method);
  const yearPolicies = (policies || []).filter((p) => p.academicYear === year);
  const found = yearPolicies.some((p) => p.family === overall.policy);
  // keep the saved policy if the list could not be loaded
  const chosenPolicy = !policies || found ? overall.policy || "" : "";
  const policyGone = policies && year && overall.policy && !found;
  const payload = () => ({
    excluded: form.excluded,
    weights: form.weights,
    ...Object.fromEntries(POSITIONS.map(([key]) => [key, form[key]])),
    overall: {
      ...overall,
      policy: overall.method === "none" ? undefined : chosenPolicy || undefined,
      bestN: overall.bestN === "" ? undefined : Number(overall.bestN),
      minSubjects: overall.minSubjects === "" ? undefined : Number(overall.minSubjects),
    },
    ranking,
  });

  const act = async (work, message) => {
    setBusy(true);
    try { await work(); await load(); toast.success(message); } catch (err) { fail(err); } finally { setBusy(false); }
  };
  const save = () => act(() => API.put("/result-rules", { academicYear: year, classId: classId || null, ...payload() }), "Rules saved");

  return (
    <div className="space-y-3">
      <Card title="1. Year and class" hint="Set rules for all classes first, then override any class that differs.">
        <div className="flex flex-wrap gap-2">
          {years.map((y) => <Chip key={y.year} on={y.year === year} onClick={() => setYear(y.year)}>{y.year}</Chip>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip on={!classId} onClick={() => setClassId("")}>All classes</Chip>
          {classes.map((c) => (
            <Chip key={c._id} on={classId === c._id} onClick={() => setClassId(c._id)}>
              {c.name}{rules.some((r) => r.class === c._id) && " •"}
            </Chip>
          ))}
        </div>
        {classId && !own && <p className="text-xs text-slate-500">This class follows the all-classes rules. Saving creates its own.</p>}
      </Card>

      <Card title="2. Subjects in the overall result" hint="Tap to include or exclude. A higher weight counts for more; blank means 1.">
        <div className="grid sm:grid-cols-2 gap-2">
          {subjects.map((s) => {
            const counts = !form.excluded.includes(s._id);
            return (
              <div key={s._id} className={`flex items-center justify-between gap-2 border rounded-xl p-3 ${counts ? "border-slate-200 bg-white" : "border-dashed bg-slate-50"}`}>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={counts} onChange={() => toggleSubject(s._id)} className="w-4 h-4 accent-orange-500" />
                  {s.name}
                </label>
                {counts && (
                  <input type="number" min="0.1" step="0.5" placeholder="1" aria-label={`${s.name} weight`} value={weightOf(s._id)}
                    onChange={(e) => setWeight(s._id, e.target.value)} className="w-16 border border-slate-200 rounded-lg px-2 py-1 text-sm" />
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="3. Overall result" hint="How subject results combine into one result for each learner.">
        <div className="grid sm:grid-cols-2 gap-2">
          {METHODS.map(([key, label, help]) => (
            <label key={key} className={`flex gap-2 border rounded-xl p-3 ${overall.method === key ? "border-orange-500" : "border-slate-200"}`}>
              <input type="radio" name="overall-method" checked={overall.method === key} onChange={() => setOverall({ method: key })} className="accent-orange-500" />
              <span><b className="block text-sm">{label}</b><span className="text-xs text-slate-500">{help}</span></span>
            </label>
          ))}
        </div>
        {overall.method !== "none" && (
          <label className="block text-xs font-semibold text-slate-600">
            Overall grading policy
            <select value={chosenPolicy} onChange={(e) => setOverall({ policy: e.target.value })} className={input}>
              <option value="">{["mean", "competency"].includes(overall.method) ? "Use the class general grading policy" : "No overall grade"}</option>
              {yearPolicies.map((p) => <option key={p.family} value={p.family}>{p.name}</option>)}
            </select>
            {policyGone && <span className="block text-red-600 mt-1">The saved policy is no longer active. Choose another before saving.</span>}
          </label>
        )}
        {overall.method !== "none" && (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold text-slate-600">
              Count best subjects
              <input type="number" min="0" value={overall.bestN ?? ""} placeholder="All" onChange={(e) => setOverall({ bestN: e.target.value })} className={input} />
            </label>
            <label className="text-xs font-semibold text-slate-600">
              Minimum subjects needed
              <input type="number" min="0" value={overall.minSubjects ?? ""} placeholder="1" onChange={(e) => setOverall({ minSubjects: e.target.value })} className={input} />
            </label>
          </div>
        )}
        {numeric && Number(overall.bestN) > 0 && (
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1">Subjects that always count</p>
            <div className="flex flex-wrap gap-1">
              {subjects.filter((s) => !form.excluded.includes(s._id)).map((s) => (
                <Chip key={s._id} on={overall.compulsory.includes(s._id)} onClick={() => setOverall({ compulsory: toggle(overall.compulsory, s._id) })}>{s.name}</Chip>
              ))}
            </div>
          </div>
        )}
      </Card>

      <Card title="4. Positions">
        {POSITIONS.map(([key, label, help]) => (
          <Toggle key={key} on={form[key]} label={label} help={help} onClick={() => setForm((f) => ({ ...f, [key]: !f[key] }))} />
        ))}
        <Toggle on={ranking.level} label="Education level position" help="Rank across classes in the same level with the same grading basis" onClick={() => setRanking({ level: !ranking.level })} />
        <Toggle on={ranking.school} label="School-wide position" help="Rank only against learners graded on the same basis" onClick={() => setRanking({ school: !ranking.school })} />
      </Card>

      <Card title="5. Ties and eligibility">
        <div>
          <p className="text-xs font-semibold text-slate-600 mb-1">When two learners are equal</p>
          <div className="flex flex-wrap gap-2">
            {TIES.map(([key, label]) => <Chip key={key} on={ranking.method === key} onClick={() => setRanking({ method: key })}>{label}</Chip>)}
          </div>
        </div>
        {INCLUDE.map(([key, label, help]) => (
          <Toggle key={key} on={ranking.include[key]} label={label} help={help} onClick={() => setRanking({ include: { ...ranking.include, [key]: !ranking.include[key] } })} />
        ))}
        <p className="text-xs font-semibold text-slate-600">Learners left out of ranking</p>
        <StudentPicker label="Leave a learner out" students={students} value={ranking.excludedStudents} onChange={(excludedStudents) => setRanking({ excludedStudents })} />
      </Card>

      <Card title="6. Ranking groups" hint="Extra positions for groups you define, ranked within each class.">
        {ranking.groups.map((g, i) => (
          <div key={i} className="border border-slate-200 rounded-xl p-3 space-y-2">
            <div className="flex gap-2">
              <input value={g.name} onChange={(e) => setGroup(i, { name: e.target.value })} placeholder="Group name" aria-label="Group name" className={input} />
              <Chip onClick={() => setRanking({ groups: ranking.groups.filter((_, n) => n !== i) })}>Remove</Chip>
            </div>
            <StudentPicker label="Add a learner to this group" students={students} value={g.students} onChange={(members) => setGroup(i, { students: members })} />
          </div>
        ))}
        <Chip onClick={() => setRanking({ groups: [...ranking.groups, { name: "", students: [] }] })}>Add group</Chip>
      </Card>

      <Card title="7. Try these rules" hint="Uses sample scores. Nothing is saved.">
        <Preview year={year} classId={classId} rule={{ ...payload(), academicYear: year }} subjects={subjects} />
      </Card>

      <div className="sticky bottom-0 bg-white border border-slate-200 rounded-xl p-3 flex justify-end gap-2">
        {classId && own && <Chip disabled={busy} onClick={() => act(() => API.delete(`/result-rules/${own._id}`), "Override removed")}>Remove override</Chip>}
        <Chip on disabled={busy || !year} onClick={save}>Save rules</Chip>
      </div>
    </div>
  );
}
