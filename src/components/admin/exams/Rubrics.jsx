import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const input = "w-full border border-slate-200 rounded-lg px-3 py-2 text-sm";
const LEVELS = [
  { code: "EE", label: "Exceeding Expectations", points: 4 }, { code: "ME", label: "Meeting Expectations", points: 3 },
  { code: "AE", label: "Approaching Expectations", points: 2 }, { code: "BE", label: "Below Expectations", points: 1 },
];

export default function Rubrics() {
  const [rubrics, setRubrics] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => API.get("/rubrics").then((r) => setRubrics(r.data.rubrics)).catch(fail);
  useEffect(() => {
    load();
    API.get("/subjects").then((r) => setSubjects(r.data.subjects)).catch(fail);
    API.get("/classes").then((r) => setClasses(r.data.classes)).catch(fail);
    API.get("/school-config").then((r) => setYears(r.data.school.academicYears || [])).catch(fail);
  }, []);

  const set = (change) => setForm((f) => ({ ...f, ...change }));
  const setRow = (list, i, change) => set({ [list]: form[list].map((r, j) => (j === i ? { ...r, ...change } : r)) });
  const create = () => setForm({
    name: "", academicYear: years.find((y) => y.isCurrent)?.year || "", subject: "",
    classes: [], levels: LEVELS, criteria: [{ name: "", description: "" }], active: true,
  });

  const save = async () => {
    if (!form.name.trim() || !form.subject || !form.academicYear) return toast.info("Add a name, year and subject");
    setBusy(true);
    try {
      if (form._id) await API.put(`/rubrics/${form._id}`, form);
      else await API.post("/rubrics", form);
      toast.success("Rubric saved");
      setForm(null);
      await load();
    } catch (err) { fail(err); } finally { setBusy(false); }
  };

  const rows = (list, fields, label) => (
    <>
      {form[list].map((r, i) => (
        <div key={r._id || i} className="flex flex-wrap gap-2 border border-slate-200 rounded-xl p-2">
          {fields.map(([key, placeholder, width, type]) => (
            <input key={key} type={type || "text"} aria-label={placeholder} className={`${input} ${width}`} placeholder={placeholder}
              value={r[key] ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                setRow(list, i, { [key]: type === "number" && v !== "" ? Number(v) : v });
              }} />
          ))}
          <button type="button" aria-label="Remove" className="text-red-500 px-2 ml-auto" onClick={() => set({ [list]: form[list].filter((_, j) => j !== i) })}>✕</button>
        </div>
      ))}
      <button type="button" className="text-sm font-semibold text-orange-600" onClick={() => set({ [list]: [...form[list], {}] })}>+ Add {label}</button>
    </>
  );

  if (!form) {
    return (
      <div className="space-y-3">
        <Chip on onClick={create}>+ New rubric</Chip>
        <div className="grid sm:grid-cols-2 gap-3">
          {rubrics.map((r) => (
            <button key={r._id} onClick={() => setForm({ ...r, subject: r.subject?._id || "" })}
              className="text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-orange-300">
              <b className="block text-sm">{r.name}{!r.active && " (inactive)"}</b>
              <span className="text-xs text-slate-500">{r.subject?.name} · {r.academicYear} · {r.criteria.length} criteria · {r.levels.map((l) => l.code).join(" ")}</span>
            </button>
          ))}
        </div>
        {!rubrics.length && <p className="text-sm text-slate-400 border border-dashed rounded-2xl p-6 text-center">No rubrics yet.</p>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Card title="1. Name and year">
        <input className={input} placeholder="e.g. PP1 Language activities" value={form.name} onChange={(e) => set({ name: e.target.value })} />
        <div className="flex flex-wrap gap-2">
          {years.map((y) => <Chip key={y.year} on={form.academicYear === y.year} onClick={() => set({ academicYear: y.year })}>{y.year}</Chip>)}
        </div>
      </Card>
      <Card title="2. Subject">
        <div className="flex flex-wrap gap-2">
          {subjects.map((s) => <Chip key={s._id} on={form.subject === s._id} onClick={() => set({ subject: s._id })}>{s.name}</Chip>)}
        </div>
      </Card>
      <Card title="3. Classes" hint="Select none to cover all classes.">
        <div className="flex flex-wrap gap-2">
          {classes.map((c) => (
            <Chip key={c._id} on={form.classes.includes(c._id)}
              onClick={() => set({ classes: form.classes.includes(c._id) ? form.classes.filter((x) => x !== c._id) : [...form.classes, c._id] })}>{c.name}</Chip>
          ))}
        </div>
      </Card>
      <Card title="4. Performance levels" hint="Give higher levels more points. Points pick out strengths and areas to improve.">
        {rows("levels", [["code", "Code", "max-w-[6rem]"], ["label", "Meaning", "flex-1"], ["points", "Points", "max-w-[6rem]", "number"], ["description", "Description (optional)", ""]], "level")}
      </Card>
      <Card title="5. What is assessed">{rows("criteria", [["name", "Criterion", ""], ["description", "What to look for", ""]], "criterion")}</Card>
      <div className="sticky bottom-0 bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap justify-end gap-2">
        <Chip on={form.active} onClick={() => set({ active: !form.active })}>{form.active ? "Active" : "Inactive"}</Chip>
        <Chip onClick={() => setForm(null)}>Cancel</Chip>
        <Chip on disabled={busy} onClick={save}>Save rubric</Chip>
      </div>
    </div>
  );
}
