import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card, Confirm } from "./examKit";

const input = "w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-300 disabled:bg-slate-50";
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const num = (v) => (v === "" ? "" : Number(v));
const TYPES = ["Theory", "Practical", "Oral", "Project", "Coursework", "Assignment", "Presentation"];
const METHODS = {
  weighted: ["Weighted", "Each paper counts by its percentage"],
  total: ["Total marks", "Add all marks together"],
  average: ["Average", "Average of the paper percentages"],
  bestOf: ["Best papers", "Only the highest papers count"],
};
const SCALES = ["percentage", "competency", "rubric", "letter", "points", "descriptive", "custom"];
const TONE = { draft: "bg-slate-100 text-slate-600", active: "bg-emerald-100 text-emerald-700", archived: "bg-amber-100 text-amber-700" };

// starting points only: edit to match the school's own rules
const bands = (rows) => rows.map(([min, grade, descriptor, points]) => ({ min, grade, descriptor, points }));
const TEMPLATES = {
  "Letter A–E": ["letter", bands([[75, "A", "Excellent", 5], [60, "B", "Good", 4], [50, "C", "Average", 3], [40, "D", "Below average", 2], [0, "E", "Needs support", 1]])],
  "CBC 4 levels": ["competency", bands([[80, "EE", "Exceeding Expectations", 4], [60, "ME", "Meeting Expectations", 3], [40, "AE", "Approaching Expectations", 2], [0, "BE", "Below Expectations", 1]])],
  "CBC 8 levels": ["competency", bands([[90, "EE1", "Exceeding", 8], [75, "EE2", "Exceeding", 7], [58, "ME1", "Meeting", 6], [41, "ME2", "Meeting", 5], [31, "AE1", "Approaching", 4], [21, "AE2", "Approaching", 3], [11, "BE1", "Below", 2], [0, "BE2", "Below", 1]])],
};

const Field = ({ label, children }) => <label className="block text-xs font-semibold text-slate-500 space-y-1">{label}{children}</label>;

export default function ExamSetup() {
  const [kind, setKind] = useState("grading");
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [years, setYears] = useState([]);
  const [marks, setMarks] = useState({});
  const [preview, setPreview] = useState(null);
  const [test, setTest] = useState("");
  const [question, setQuestion] = useState(false);
  const [busy, setBusy] = useState(false);

  const grading = kind === "grading";
  const overall = grading && form?.purpose === "overall";
  const current = years.find((y) => y.isCurrent)?.year || "";

  const load = useCallback(
    () => API.get("/exams/config", { params: { kind } }).then((r) => setItems(r.data.items)).catch(fail),
    [kind]
  );
  useEffect(() => { setItems([]); setForm(null); load(); }, [load]);
  useEffect(() => {
    API.get("/subjects").then((r) => setSubjects(r.data.subjects)).catch(fail);
    API.get("/school-config").then((r) => setYears(r.data.school.academicYears || [])).catch(fail);
    API.get("/classes").then((r) => setClasses(r.data.classes)).catch(fail);
  }, []);

  const open = (item) => { setForm(item); setMarks({}); setPreview(null); setTest(""); };
  const create = () => open({
    name: "", academicYear: current, classes: [], subject: "", method: "weighted", outOf: 100,
    purpose: "subject", scale: "letter", usePoints: true, passMark: 40,
    papers: grading ? [] : [{ name: "Paper 1", type: "Theory", maxScore: 100, weight: 100, required: true, active: true }],
    bands: grading ? TEMPLATES["Letter A–E"][1] : [],
  });

  const set = (change) => { setForm((f) => ({ ...f, ...change })); setPreview(null); };
  const list = grading ? "bands" : "papers";
  const setRow = (i, change) => set({ [list]: form[list].map((r, j) => (j === i ? { ...r, ...change } : r)) });
  const removeRow = (i) => { set({ [list]: form[list].filter((_, j) => j !== i) }); setMarks({}); };
  const move = (i, step) => {
    const next = [...form.papers];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    set({ papers: next });
    setMarks({});
  };
  const toggle = (id) => set({ classes: form.classes.includes(id) ? form.classes.filter((x) => x !== id) : [...form.classes, id] });

  const body = () => ({ ...form, kind, subject: overall ? "" : form.subject || "", classes: overall ? [] : form.classes });
  const act = async (work) => {
    setBusy(true);
    try { await work(); await load(); } catch (err) { fail(err); } finally { setBusy(false); }
  };
  const save = async () => {
    const res = form._id ? await API.put(`/exams/config/${form._id}`, body()) : await API.post("/exams/config", body());
    open(res.data.item);
    return res.data.item;
  };
  const post = (action) => act(async () => {
    const item = action === "activate" ? await save() : form;
    const res = await API.post(`/exams/config/${item._id}/${action}`);
    open(res.data.item);
    toast.success("Done");
  });
  const remove = (yes) => {
    setQuestion(false);
    if (yes) act(async () => { await API.delete(`/exams/config/${form._id}`); setForm(null); });
  };
  // the backend does the grading, so the preview always matches real results
  const runPreview = () =>
    API.post("/exams/config/preview", { config: body(), marks, samples: grading ? [Number(test)] : [] })
      .then((r) => setPreview(r.data)).catch(fail);

  const locked = form?.status && form.status !== "draft";
  const activePapers = (form?.papers || []).filter((p) => p.active !== false);
  const weight = activePapers.reduce((t, p) => t + (Number(p.weight) || 0), 0);
  const general = items.filter((i) => i.status === "active" && i.academicYear === current && i.purpose !== "overall" && !i.subject);
  const uncovered = grading ? classes.filter((c) => !general.some((i) => !i.classes.length || i.classes.includes(c._id))) : [];
  const scope = (it) => it.purpose === "overall" ? "Overall performance" :
    `${it.subject ? subjects.find((s) => s._id === it.subject)?.name || "Subject" : "All subjects"} · ${it.classes.length ? it.classes.map((id) => classes.find((c) => c._id === id)?.name).join(", ") : "All classes"}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex gap-2">
          <Chip on={grading} onClick={() => setKind("grading")}>Grading policies</Chip>
          <Chip on={!grading} onClick={() => setKind("papers")}>Subject papers</Chip>
        </div>
        <Chip on onClick={create}>+ New {grading ? "policy" : "paper setup"}</Chip>
      </div>

      {uncovered.length > 0 && (
        <p className="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-xl p-3">
          No active general policy for {uncovered.map((c) => c.name).join(", ")}.
        </p>
      )}

      <div className="grid lg:grid-cols-3 gap-4 items-start">
        <div className="space-y-2">
          {!items.length && <p className="text-sm text-slate-400">Nothing set up yet.</p>}
          {items.map((it) => (
            <button key={it._id} onClick={() => open(it)}
              className={`w-full text-left bg-white border rounded-xl p-3 text-xs space-y-1 ${form?._id === it._id ? "border-orange-500" : "border-slate-200"}`}>
              <div className="flex justify-between gap-2">
                <b className="text-sm">{it.name} · v{it.version}</b>
                <span className={`px-2 py-0.5 rounded-full font-bold ${TONE[it.status]}`}>{it.status}</span>
              </div>
              <p>{scope(it)}</p>
              <p className="text-slate-400">
                {it.academicYear} · {grading ? it.bands.map((b) => b.grade).join(" ") : it.papers.map((p) => `${p.name} /${p.maxScore}`).join(", ")}
              </p>
            </button>
          ))}
        </div>

        {!form ? (
          <p className="lg:col-span-2 border border-dashed rounded-2xl p-10 text-center text-sm text-slate-400">Choose an item or create a new one.</p>
        ) : (
          <div className="lg:col-span-2 space-y-3">
            {locked && <p className="bg-slate-50 rounded-xl p-3 text-sm">This version is {form.status} and read-only. Choose “New version” to change it.</p>}
            <fieldset disabled={locked || busy} className="space-y-3">
              <Card title="Name and year">
                <Field label="Name"><input className={input} value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
                <div className="flex flex-wrap gap-2">
                  {years.map((y) => <Chip key={y.year} on={y.year === form.academicYear} onClick={() => set({ academicYear: y.year })}>{y.year}</Chip>)}
                </div>
                {grading && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <Chip on={!overall} onClick={() => set({ purpose: "subject" })}>Subject grades</Chip>
                      <Chip on={overall} onClick={() => set({ purpose: "overall" })}>Overall performance</Chip>
                    </div>
                    <Field label="Scale type">
                      <select className={input} value={form.scale || "percentage"} onChange={(e) => set({ scale: e.target.value })}>
                        {SCALES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </Field>
                    <Chip on={form.usePoints !== false} onClick={() => set({ usePoints: form.usePoints === false })}>
                      {form.usePoints === false ? "Points off" : "Points on"}
                    </Chip>
                    {overall && (
                      <Field label="Highest possible score (blank means 100)">
                        <input type="number" className={input} value={form.scaleMax ?? ""} onChange={(e) => set({ scaleMax: num(e.target.value) })} />
                      </Field>
                    )}
                  </>
                )}
              </Card>

              {!overall && (
                <Card title="Subject and classes" hint={grading ? "No class selected means all classes." : "Select the classes that sit these papers."}>
                  <select className={input} value={form.subject || ""} onChange={(e) => set({ subject: e.target.value })}>
                    <option value="">{grading ? "All subjects" : "Choose a subject"}</option>
                    {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                  <div className="flex flex-wrap gap-2">
                    {classes.map((c) => <Chip key={c._id} on={form.classes.includes(c._id)} onClick={() => toggle(c._id)}>{c.name}</Chip>)}
                  </div>
                </Card>
              )}

              {!grading && (
                <Card title="How papers combine">
                  {Object.entries(METHODS).map(([key, [label, help]]) => (
                    <label key={key} className="flex gap-2 text-sm">
                      <input type="radio" checked={form.method === key} onChange={() => set({ method: key })} />
                      <span><b>{label}</b> <span className="text-slate-500">{help}</span></span>
                    </label>
                  ))}
                  {form.method === "bestOf" && (
                    <Field label="How many papers count"><input type="number" min="1" className={input} value={form.bestOf ?? ""} onChange={(e) => set({ bestOf: num(e.target.value) })} /></Field>
                  )}
                  <Field label="Subject total"><input type="number" min="1" className={input} value={form.outOf ?? ""} onChange={(e) => set({ outOf: num(e.target.value) })} /></Field>
                </Card>
              )}

              <Card title={grading ? "Grade bands" : "Papers"}>
                {grading && (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(TEMPLATES).map(([label, [scale, rows]]) => <Chip key={label} onClick={() => set({ scale, bands: rows })}>{label}</Chip>)}
                  </div>
                )}
                {form[list].map((r, i) => (
                  <div key={r._id || i} className="border border-slate-200 rounded-xl p-3 space-y-2">
                    {grading ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {[["min", "From", true], ["max", "To (optional)", true], ["grade", "Code"], ["descriptor", "Descriptor"], ["description", "Description"], ["points", "Points", true]]
                          .filter(([key]) => key !== "points" || form.usePoints !== false)
                          .map(([key, label, isNum]) => (
                            <Field key={key} label={label}>
                              <input type={isNum ? "number" : "text"} className={input} value={r[key] ?? ""}
                                onChange={(e) => setRow(i, { [key]: isNum ? num(e.target.value) : e.target.value })} />
                            </Field>
                          ))}
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <Field label="Name"><input className={input} value={r.name || ""} onChange={(e) => setRow(i, { name: e.target.value })} /></Field>
                          <Field label="Type"><input list="paper-types" className={input} value={r.type ?? ""} onChange={(e) => setRow(i, { type: e.target.value })} /></Field>
                          <Field label="Out of"><input type="number" className={input} value={r.maxScore ?? ""} onChange={(e) => setRow(i, { maxScore: num(e.target.value) })} /></Field>
                          {form.method === "weighted" && (
                            <Field label="Weight %"><input type="number" className={input} value={r.weight ?? ""} onChange={(e) => setRow(i, { weight: num(e.target.value) })} /></Field>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <Chip on={r.required !== false} onClick={() => setRow(i, { required: r.required === false })}>{r.required === false ? "Optional" : "Compulsory"}</Chip>
                          <Chip on={r.active !== false} onClick={() => { setRow(i, { active: r.active === false }); setMarks({}); }}>{r.active === false ? "Inactive" : "Active"}</Chip>
                          <Chip disabled={i === 0} onClick={() => move(i, -1)}>↑</Chip>
                          <Chip disabled={i === form.papers.length - 1} onClick={() => move(i, 1)}>↓</Chip>
                        </div>
                      </>
                    )}
                    <button type="button" onClick={() => removeRow(i)} className="text-xs font-semibold text-red-600">Remove</button>
                  </div>
                ))}
                <datalist id="paper-types">{TYPES.map((t) => <option key={t} value={t} />)}</datalist>
                <Chip onClick={() => set({ [list]: [...form[list], {}] })}>+ Add {grading ? "band" : "paper"}</Chip>
                {!grading && form.method === "weighted" && (
                  <p className={`text-sm font-bold ${weight === 100 ? "text-emerald-600" : "text-red-600"}`}>Total weighting: {weight}% of 100%</p>
                )}
                {grading && (
                  <Field label="Pass mark"><input type="number" className={input} value={form.passMark ?? ""} onChange={(e) => set({ passMark: num(e.target.value) })} /></Field>
                )}
              </Card>
            </fieldset>

            <Card title={grading ? "Try a score" : "Try sample marks"}>
              {grading ? (
                <input type="number" className={input} value={test} onChange={(e) => { setTest(e.target.value); setPreview(null); }} />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {activePapers.map((p, i) => (
                    <input key={p._id || i} type="number" className={input} placeholder={`${p.name || "Paper"} /${p.maxScore || "?"}`}
                      value={marks[p._id ?? i] ?? ""} onChange={(e) => { setMarks((m) => ({ ...m, [p._id ?? i]: e.target.value })); setPreview(null); }} />
                  ))}
                </div>
              )}
              <Chip disabled={grading && test === ""} onClick={runPreview}>Calculate</Chip>
              {preview && (
                <p className="text-sm font-bold">
                  {grading
                    ? preview.results[0]?.band ? `${preview.results[0].band.grade} ${preview.results[0].band.descriptor || ""}` : "No band covers this score"
                    : preview.complete ? `${preview.percentage}% (${preview.marks} marks)` : `Incomplete: ${preview.missing.join(", ")}`}
                </p>
              )}
            </Card>

            <div className="sticky bottom-0 bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap justify-end gap-2">
              {!locked && form._id && <Chip disabled={busy} onClick={() => setQuestion(true)}>Delete draft</Chip>}
              {form._id && <Chip disabled={busy} onClick={() => post("duplicate")}>New version</Chip>}
              {form.status === "active" && <Chip disabled={busy} onClick={() => post("archive")}>Archive</Chip>}
              {!locked && <Chip disabled={busy} onClick={() => act(async () => { await save(); toast.success("Draft saved"); })}>Save draft</Chip>}
              {!locked && <Chip on disabled={busy} onClick={() => post("activate")}>Save and activate</Chip>}
            </div>
          </div>
        )}
      </div>
      {question && <Confirm message="Delete this draft?" onAnswer={remove} />}
    </div>
  );
}
