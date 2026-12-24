import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const BLANK = { excluded: [], weights: [], classPosition: true, streamPosition: true, genderPosition: false, subjectPosition: true };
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
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    API.get("/school-config").then((r) => {
      const list = r.data.school.academicYears || [];
      setYears(list);
      setYear(list.find((y) => y.isCurrent)?.year || list[0]?.year || "");
    }).catch(fail);
    API.get("/classes").then((r) => setClasses(r.data.classes)).catch(fail);
    API.get("/subjects").then((r) => setSubjects(r.data.subjects)).catch(fail);
  }, []);

  const load = () => year && API.get("/result-rules", { params: { academicYear: year } }).then((r) => setRules(r.data.rules)).catch(fail);
  useEffect(() => { setRules([]); load(); }, [year]);

  const own = rules.find((r) => (r.class || "") === classId);
  const fallback = rules.find((r) => !r.class);
  useEffect(() => { setForm({ ...BLANK, ...(own || fallback) }); }, [rules, classId]);

  const toggleSubject = (id) => setForm((f) => ({
    ...f, excluded: f.excluded.includes(id) ? f.excluded.filter((x) => x !== id) : [...f.excluded, id],
  }));
  const weightOf = (id) => form.weights.find((w) => w.subject === id)?.weight ?? "";
  const setWeight = (id, value) => setForm((f) => ({
    ...f,
    weights: [...f.weights.filter((w) => w.subject !== id), ...(value === "" ? [] : [{ subject: id, weight: Number(value) }])],
  }));

  const act = async (work, message) => {
    setBusy(true);
    try { await work(); await load(); toast.success(message); } catch (err) { fail(err); } finally { setBusy(false); }
  };
  const save = () => act(() => API.put("/result-rules", {
    academicYear: year,
    classId: classId || null,
    excluded: form.excluded,
    weights: form.weights,
    ...Object.fromEntries(POSITIONS.map(([key]) => [key, form[key]])),
  }), "Rules saved");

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

      <Card title="3. Positions">
        {POSITIONS.map(([key, label, help]) => (
          <button key={key} type="button" role="switch" aria-checked={form[key]} onClick={() => setForm((f) => ({ ...f, [key]: !f[key] }))}
            className="w-full flex items-center justify-between gap-3 text-left border border-slate-200 rounded-xl p-3">
            <span><b className="block text-sm">{label}</b><span className="text-xs text-slate-500">{help}</span></span>
            <span className={`shrink-0 w-11 h-6 rounded-full p-0.5 ${form[key] ? "bg-orange-500" : "bg-slate-300"}`}>
              <span className={`block w-5 h-5 bg-white rounded-full transition ${form[key] ? "translate-x-5" : ""}`} />
            </span>
          </button>
        ))}
      </Card>

      <div className="sticky bottom-0 bg-white border border-slate-200 rounded-xl p-3 flex justify-end gap-2">
        {classId && own && <Chip disabled={busy} onClick={() => act(() => API.delete(`/result-rules/${own._id}`), "Override removed")}>Remove override</Chip>}
        <Chip on disabled={busy || !year} onClick={save}>Save rules</Chip>
      </div>
    </div>
  );
}
