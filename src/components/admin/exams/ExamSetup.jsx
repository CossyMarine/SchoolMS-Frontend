import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card, Confirm } from "./examKit";

const input = "w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white disabled:bg-slate-50";
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const num = (v) => (v === "" ? "" : Number(v));
const TYPES = ["Theory", "Practical", "Oral", "Project", "Coursework"];
const METHODS = { weighted: "Weighted papers", total: "Total marks", bestOf: "Best papers only" };
const TONE = { draft: "bg-slate-100 text-slate-600", active: "bg-emerald-100 text-emerald-700", archived: "bg-amber-100 text-amber-700" };
// example scale, edit to match the school
const SCALE = [[75, "A", "Excellent", 5], [60, "B", "Good", 4], [50, "C", "Average", 3], [40, "D", "Below average", 2], [0, "E", "Needs support", 1]]
  .map(([min, grade, descriptor, points]) => ({ min, grade, descriptor, points }));

const Field = ({ label, children }) => <label className="block text-[10px] font-semibold text-slate-500 space-y-1">{label}{children}</label>;
const Badge = ({ status }) => <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${TONE[status]}`}>{status}</span>;

export default function ExamSetup() {
  const [kind, setKind] = useState("grading");
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [years, setYears] = useState([]);
  const [offered, setOffered] = useState({});
  const [marks, setMarks] = useState({});
  const [preview, setPreview] = useState(null);
  const [test, setTest] = useState("");
  const [question, setQuestion] = useState(null);
  const [busy, setBusy] = useState(false);

  const grading = kind === "grading";
  const current = years.find((y) => y.isCurrent)?.year || "";
  const nameOf = (id) => classes.find((c) => c._id === id)?.name;
  const subjectName = (id) => subjects.find((s) => s._id === id)?.name;

  const load = useCallback(
    () => API.get("/exams/config", { params: { kind } }).then((r) => setItems(r.data.items)).catch(fail),
    [kind]
  );
  useEffect(() => { setItems([]); setForm(null); load(); }, [load]);

  useEffect(() => {
    API.get("/subjects").then((r) => setSubjects(r.data.subjects)).catch(fail);
    API.get("/school-config").then((r) => setYears(r.data.school.academicYears || [])).catch(fail);
    API.get("/classes").then(async (r) => {
      setClasses(r.data.classes);
      const pairs = await Promise.all(r.data.classes.map(async (c) => {
        const res = await API.get("/class-subjects", { params: { classId: c._id } });
        const list = [...(res.data.compulsory || []), ...(res.data.optional || [])];
        return [c._id, list.filter((l) => l.subject).map((l) => l.subject.name)];
      }));
      setOffered(Object.fromEntries(pairs));
    }).catch(fail);
  }, []);

  const open = (item) => { setForm(item); setMarks({}); setPreview(null); setTest(""); };
  const create = () => open({
    name: grading ? `General grading ${current}`.trim() : "",
    academicYear: current, classes: [], subject: "", method: "weighted", passMark: 40,
    papers: grading ? [] : [{ name: "Paper 1", type: "Theory", maxScore: 100, weight: 100, required: true }],
    bands: grading ? SCALE : [],
  });

  const set = (change) => { setForm((f) => ({ ...f, ...change })); setPreview(null); };
  const list = grading ? "bands" : "papers";
  const setRow = (i, change) => set({ [list]: form[list].map((r, j) => (j === i ? { ...r, ...change } : r)) });
  const toggle = (id) => set({ classes: form.classes.includes(id) ? form.classes.filter((x) => x !== id) : [...form.classes, id] });

  const act = async (work) => {
    setBusy(true);
    try { await work(); await load(); } catch (err) { fail(err); } finally { setBusy(false); }
  };
  const save = async () => {
    const body = { ...form, kind };
    const res = form._id ? await API.put(`/exams/config/${form._id}`, body) : await API.post("/exams/config", body);
    open(res.data.item);
    return res.data.item;
  };
  const post = (action) => act(async () => {
    const item = action === "activate" ? await save() : form;
    const res = await API.post(`/exams/config/${item._id}/${action}`);
    open(res.data.item);
    toast.success(action === "activate" ? "Now active" : "Done");
  });
  const remove = (yes) => {
    setQuestion(null);
    if (yes) act(async () => { await API.delete(`/exams/config/${form._id}`); setForm(null); });
  };
  const runPreview = () =>
    API.post("/exams/config/preview", { config: { ...form, kind }, marks }).then((r) => setPreview(r.data)).catch(fail);

  const locked = form?.status && form.status !== "draft";
  const active = items.filter((i) => i.status === "active" && i.academicYear === current);
  const uncovered = grading && !active.some((i) => !i.classes.length)
    ? classes.filter((c) => !active.some((i) => i.classes.includes(c._id)))
    : [];
  const weight = form?.papers?.reduce((t, p) => t + (Number(p.weight) || 0), 0);
  const sorted = [...(form?.bands || [])].filter((b) => b.min !== "" && b.min !== undefined).sort((a, b) => b.min - a.min);
  const testGrade = test === "" ? null : sorted.find((b) => Number(test) >= b.min);
  const covered = form?.classes?.length ? classes.filter((c) => form.classes.includes(c._id)) : classes;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Chip on={grading} onClick={() => setKind("grading")}>Grading scales</Chip>
        <Chip on={!grading} onClick={() => setKind("papers")}>Subject papers</Chip>
        <span className="flex-1" />
        <Chip on onClick={create}>+ New {grading ? "scale" : "paper setup"}</Chip>
      </div>

      <p className="text-xs text-slate-500">
        {grading ? "A grading scale turns each subject’s mark into a grade." : "Paper setups combine a subject’s papers into one mark."}
        {current ? ` Current year: ${current}.` : " No current year is set in the academic calendar."}
      </p>

      {uncovered.length > 0 && (
        <p className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl p-3">
          No active grading scale for: {uncovered.map((c) => c.name).join(", ")}
        </p>
      )}

      <div className="grid lg:grid-cols-3 gap-4 items-start">
        <div className="space-y-2">
          {!items.length && <p className="text-xs text-slate-400">Nothing set up yet.</p>}
          {items.map((it) => (
            <button key={it._id} onClick={() => open(it)}
              className={`w-full text-left bg-white border rounded-xl p-3 text-xs space-y-1 ${form?._id === it._id ? "border-orange-500" : "border-slate-200"}`}>
              <div className="flex justify-between gap-2"><b>{it.name} · v{it.version}</b><Badge status={it.status} /></div>
              <p className="text-slate-500">{[it.academicYear, subjectName(it.subject)].filter(Boolean).join(" · ")}</p>
              <p className="text-slate-700">{it.classes.length ? it.classes.map(nameOf).join(", ") : "All classes"}</p>
              <p className="text-slate-400">
                {grading
                  ? [...it.bands].sort((a, b) => b.min - a.min).map((b) => `${b.grade} ${b.min}+`).join(" · ")
                  : it.papers.map((p) => `${p.name} /${p.maxScore}`).join(" · ")}
              </p>
            </button>
          ))}
        </div>

        {form && (
          <div className="lg:col-span-2 space-y-3">
            {locked && <p className="text-xs text-slate-500">This version is {form.status}. Tap “New version” to change it.</p>}
            <fieldset disabled={locked || busy} className="space-y-3">
              <Card title="Details">
                <Field label="Name">
                  <input className={input} value={form.name} onChange={(e) => set({ name: e.target.value })} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  {years.map((y) => (
                    <Chip key={y.year} on={y.year === form.academicYear} onClick={() => set({ academicYear: y.year })}>
                      {y.year}{y.isCurrent && " · current"}
                    </Chip>
                  ))}
                </div>
                {grading && (
                  <Field label="Pass mark %">
                    <input type="number" className={input} value={form.passMark ?? ""} onChange={(e) => set({ passMark: num(e.target.value) })} />
                  </Field>
                )}
              </Card>

              {!grading && (
                <Card title="Subject and calculation">
                  <div className="flex flex-wrap gap-2">
                    {subjects.map((s) => <Chip key={s._id} on={form.subject === s._id} onClick={() => set({ subject: s._id })}>{s.name}</Chip>)}
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {Object.entries(METHODS).map(([key, label]) => <Chip key={key} on={form.method === key} onClick={() => set({ method: key })}>{label}</Chip>)}
                  </div>
                  {form.method === "bestOf" && (
                    <Field label="How many papers count">
                      <input type="number" min="1" className={input} value={form.bestOf ?? ""} onChange={(e) => set({ bestOf: num(e.target.value) })} />
                    </Field>
                  )}
                </Card>
              )}

              <Card title="Classes" hint={grading ? "Select none to cover all classes." : "Select the classes that sit these papers."}>
                <div className="flex flex-wrap gap-2">
                  {classes.map((c) => <Chip key={c._id} on={form.classes.includes(c._id)} onClick={() => toggle(c._id)}>{c.name}</Chip>)}
                </div>
                {grading && covered.map((c) => (
                  <p key={c._id} className="text-xs text-slate-500">
                    <b className="text-slate-700">{c.name}:</b> {offered[c._id]?.join(", ") || "No subjects assigned"}
                  </p>
                ))}
              </Card>

              <Card title={grading ? "Grade bands" : "Papers"}>
                {form[list].map((r, i) => (
                  <div key={i} className="border border-slate-200 rounded-xl p-3 space-y-2">
                    {grading ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <Field label="From %"><input type="number" className={input} value={r.min ?? ""} onChange={(e) => setRow(i, { min: num(e.target.value) })} /></Field>
                        <Field label="Grade"><input className={input} value={r.grade || ""} onChange={(e) => setRow(i, { grade: e.target.value })} /></Field>
                        <Field label="Descriptor"><input className={input} value={r.descriptor || ""} onChange={(e) => setRow(i, { descriptor: e.target.value })} /></Field>
                        <Field label="Points"><input type="number" className={input} value={r.points ?? ""} onChange={(e) => setRow(i, { points: num(e.target.value) })} /></Field>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-3 gap-2">
                          <Field label="Name"><input className={input} value={r.name || ""} onChange={(e) => setRow(i, { name: e.target.value })} /></Field>
                          <Field label="Out of"><input type="number" className={input} value={r.maxScore ?? ""} onChange={(e) => setRow(i, { maxScore: num(e.target.value) })} /></Field>
                          {form.method === "weighted" && (
                            <Field label="Weight %"><input type="number" className={input} value={r.weight ?? ""} onChange={(e) => setRow(i, { weight: num(e.target.value) })} /></Field>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {TYPES.map((t) => <Chip key={t} on={(r.type ?? "Theory") === t} onClick={() => setRow(i, { type: t })}>{t}</Chip>)}
                          <Chip on={r.required ?? true} onClick={() => setRow(i, { required: !(r.required ?? true) })}>
                            {(r.required ?? true) ? "Compulsory" : "Optional"}
                          </Chip>
                        </div>
                      </>
                    )}
                    <button type="button" onClick={() => { set({ [list]: form[list].filter((_, j) => j !== i) }); setMarks({}); }} className="text-xs font-semibold text-red-600">Remove</button>
                  </div>
                ))}
                <button type="button" onClick={() => set({ [list]: [...form[list], {}] })} className="text-xs font-semibold text-orange-600">
                  + Add {grading ? "band" : "paper"}
                </button>
                {!grading && form.method === "weighted" && (
                  <p className={`text-xs font-bold ${weight === 100 ? "text-emerald-600" : "text-red-600"}`}>Total weighting: {weight}%</p>
                )}
              </Card>
            </fieldset>

            {grading ? (
              <Card title="Test a mark">
                <input type="number" min="0" max="100" placeholder="e.g. 68" className={input} value={test} onChange={(e) => setTest(e.target.value)} />
                {test !== "" && (
                  <p className="text-sm font-bold">
                    {testGrade ? `${test}% → ${testGrade.grade} ${testGrade.descriptor || ""} · ${Number(test) >= form.passMark ? "Pass" : "Below pass mark"}` : "No band covers this mark"}
                  </p>
                )}
              </Card>
            ) : (
              <Card title="Test with sample marks">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {form.papers.map((p, i) => (
                    <input key={i} type="number" className={input} placeholder={`${p.name || "Paper"} /${p.maxScore || "?"}`}
                      value={marks[p._id ?? i] ?? ""}
                      onChange={(e) => { setMarks((m) => ({ ...m, [p._id ?? i]: e.target.value })); setPreview(null); }} />
                  ))}
                </div>
                <Chip onClick={runPreview}>Calculate</Chip>
                {preview && <p className="text-sm font-bold">{preview.complete ? `Result: ${preview.percentage}%` : `Incomplete: ${preview.missing.join(", ")}`}</p>}
              </Card>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              {!locked && form._id && <Chip disabled={busy} onClick={() => setQuestion("Delete this draft?")}>Delete draft</Chip>}
              {form._id && <Chip disabled={busy} onClick={() => post("duplicate")}>New version</Chip>}
              {form.status === "active" && <Chip disabled={busy} onClick={() => post("archive")}>Archive</Chip>}
              {!locked && <Chip disabled={busy} onClick={() => act(async () => { await save(); toast.success("Draft saved"); })}>Save draft</Chip>}
              {!locked && <Chip on disabled={busy} onClick={() => post("activate")}>Save and activate</Chip>}
            </div>
          </div>
        )}
      </div>
      {question && <Confirm message={question} onAnswer={remove} />}
    </div>
  );
}
