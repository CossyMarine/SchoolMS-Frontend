import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card, Confirm } from "./examKit";

const input = "w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-orange-300 disabled:bg-slate-50";
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const num = (v) => (v === "" ? "" : Number(v));
const TYPES = ["Theory", "Practical", "Oral", "Project", "Coursework"];
const METHODS = {
  weighted: ["Weighted", "Each paper counts by its percentage"],
  total: ["Total marks", "Add all marks together"],
  bestOf: ["Best papers", "Only the highest papers count"],
};
const TONE = { draft: "bg-slate-100 text-slate-600", active: "bg-emerald-100 text-emerald-700", archived: "bg-amber-100 text-amber-700" };
const COLORS = ["bg-emerald-500", "bg-teal-500", "bg-sky-500", "bg-indigo-400", "bg-amber-400", "bg-orange-500", "bg-rose-400", "bg-red-500"];

// starting points only: edit to match the school's own rules
const bands = (rows) => rows.map(([min, grade, descriptor, points]) => ({ min, grade, descriptor, points }));
const TEMPLATES = {
  "Letter A–E": bands([[75, "A", "Excellent", 5], [60, "B", "Good", 4], [50, "C", "Average", 3], [40, "D", "Below average", 2], [0, "E", "Needs support", 1]]),
  "CBC 4 levels": bands([[80, "EE", "Exceeding Expectations", 4], [60, "ME", "Meeting Expectations", 3], [40, "AE", "Approaching Expectations", 2], [0, "BE", "Below Expectations", 1]]),
  "CBC 8 levels": bands([[90, "EE1", "Exceeding", 8], [75, "EE2", "Exceeding", 7], [58, "ME1", "Meeting", 6], [41, "ME2", "Meeting", 5], [31, "AE1", "Approaching", 4], [21, "AE2", "Approaching", 3], [11, "BE1", "Below", 2], [0, "BE2", "Below", 1]]),
};

const Field = ({ label, children }) => <label className="block text-xs font-semibold text-slate-500 space-y-1">{label}{children}</label>;
const Badge = ({ status }) => <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${TONE[status]}`}>{status}</span>;

const Segments = ({ value, options, onChange }) => (
  <div className="inline-flex flex-wrap bg-slate-100 rounded-xl p-1 gap-1">
    {options.map(([key, label]) => (
      <button key={key} type="button" onClick={() => onChange(key)}
        className={`px-4 py-2 rounded-lg text-xs font-bold ${value === key ? "bg-white text-orange-600 shadow-sm" : "text-slate-500"}`}>
        {label}
      </button>
    ))}
  </div>
);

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
  const [search, setSearch] = useState("");
  const [check, setCheck] = useState("");
  const [question, setQuestion] = useState(false);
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
        return [c._id, list.filter((l) => l.subject).map((l) => l.subject)];
      }));
      setOffered(Object.fromEntries(pairs));
    }).catch(fail);
  }, []);

  const open = (item) => { setForm(item); setMarks({}); setPreview(null); setTest(""); setSearch(""); };
  const create = () => open({
    name: grading ? `General grading ${current}`.trim() : "",
    academicYear: current, classes: [], subject: "", method: "weighted", passMark: 40,
    papers: grading ? [] : [{ name: "Paper 1", type: "Theory", maxScore: 100, weight: 100, required: true }],
    bands: grading ? TEMPLATES["Letter A–E"] : [],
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
    const body = { ...form, kind, subject: form.subject || "" };
    const res = form._id ? await API.put(`/exams/config/${form._id}`, body) : await API.post("/exams/config", body);
    open(res.data.item);
    return res.data.item;
  };
  const post = (action) => act(async () => {
    const item = action === "activate" ? await save() : form;
    const res = await API.post(`/exams/config/${item._id}/${action}`);
    open(res.data.item);
    toast.success(action === "activate" ? "Policy is now active" : "Done");
  });
  const remove = (yes) => {
    setQuestion(false);
    if (yes) act(async () => { await API.delete(`/exams/config/${form._id}`); setForm(null); });
  };
  const runPreview = () =>
    API.post("/exams/config/preview", { config: { ...form, kind }, marks }).then((r) => setPreview(r.data)).catch(fail);

  // same priority order as the backend
  const active = items.filter((i) => i.status === "active" && i.academicYear === current);
  const pick = (classId, subject) => {
    const pool = active.filter((i) => (i.subject || "") === subject);
    return pool.find((i) => i.classes.includes(classId)) || pool.find((i) => !i.classes.length);
  };
  const uncovered = grading ? classes.filter((c) => !pick(c._id, "")) : [];

  const locked = form?.status && form.status !== "draft";
  const weight = form?.papers?.reduce((t, p) => t + (Number(p.weight) || 0), 0);
  const sorted = (form?.bands || []).filter((b) => b.min !== "" && b.min !== undefined).sort((a, b) => b.min - a.min);
  const testGrade = test === "" ? null : sorted.find((b) => Number(test) >= b.min);
  const found = subjects.filter((s) => s.name.toLowerCase().includes(search.toLowerCase()));
  const scope = (it) => `${it.subject ? subjectName(it.subject) || "Subject" : "All subjects"} · ${it.classes.length ? it.classes.map(nameOf).join(", ") : "All classes"}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segments value={kind} onChange={setKind} options={[["grading", "Grading policies"], ["papers", "Subject papers"]]} />
        <button onClick={create} className="bg-orange-500 text-white text-sm font-bold px-4 py-2 rounded-xl">
          + New {grading ? "policy" : "paper setup"}
        </button>
      </div>

      <p className="text-sm text-slate-500">
        {grading
          ? "A policy turns marks into grades. The most specific one wins: subject in a class, then subject in all classes, then class general, then school general."
          : "Paper setups combine a subject’s papers into one mark."}
      </p>

      {uncovered.length > 0 && (
        <p className="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-xl p-3">
          <b>Action needed:</b> no active general policy for {uncovered.map((c) => c.name).join(", ")}. Exams can’t be created for these classes.
        </p>
      )}

      <div className="grid lg:grid-cols-3 gap-4 items-start">
        <div className="space-y-2">
          {!items.length && <p className="text-sm text-slate-400 border border-dashed rounded-xl p-6 text-center">Nothing set up yet.</p>}
          {items.map((it) => (
            <button key={it._id} onClick={() => open(it)}
              className={`w-full text-left bg-white border rounded-xl p-3 text-xs space-y-1 hover:border-orange-300 ${form?._id === it._id ? "border-orange-500 ring-2 ring-orange-100" : "border-slate-200"}`}>
              <div className="flex justify-between gap-2"><b className="text-sm">{it.name} · v{it.version}</b><Badge status={it.status} /></div>
              <p className="text-slate-700">{scope(it)}</p>
              <p className="text-slate-400">
                {it.academicYear} · {grading
                  ? [...it.bands].sort((a, b) => b.min - a.min).map((b) => b.grade).join(" ")
                  : it.papers.map((p) => `${p.name} /${p.maxScore}`).join(", ")}
              </p>
            </button>
          ))}

          {grading && classes.length > 0 && (
            <Card title="Which policy applies?" hint="Pick a class to see the active policy for each subject.">
              <div className="flex flex-wrap gap-2">
                {classes.map((c) => <Chip key={c._id} on={check === c._id} onClick={() => setCheck(c._id)}>{c.name}</Chip>)}
              </div>
              {(offered[check] || []).map((s) => {
                const hit = pick(check, "") && (pick(check, s._id) || pick(check, ""));
                return (
                  <p key={s._id} className="flex justify-between gap-2 text-xs border-t border-slate-100 pt-2">
                    <span>{s.name}</span>
                    <b className={hit ? "text-slate-700" : "text-red-600"}>{hit?.name || "Missing"}</b>
                  </p>
                );
              })}
            </Card>
          )}
        </div>

        {!form ? (
          <div className="lg:col-span-2 border border-dashed border-slate-300 rounded-2xl p-10 text-center text-sm text-slate-400">
            Choose an item on the left or create a new one.
          </div>
        ) : (
          <div className="lg:col-span-2 space-y-3">
            {locked && <p className="bg-slate-50 rounded-xl p-3 text-sm text-slate-600">This version is {form.status} and read-only. Choose “New version” to change it.</p>}
            <fieldset disabled={locked || busy} className="space-y-3">
              <Card title="1. Name and year">
                <Field label="Name"><input className={input} value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
                <div className="flex flex-wrap gap-2">
                  {years.map((y) => (
                    <Chip key={y.year} on={y.year === form.academicYear} onClick={() => set({ academicYear: y.year })}>
                      {y.year}{y.isCurrent && " · current"}
                    </Chip>
                  ))}
                </div>
              </Card>

              <Card title="2. Subject">
                <input className={input} placeholder="Search subjects" value={search} onChange={(e) => setSearch(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  {grading && <Chip on={!form.subject} onClick={() => set({ subject: "" })}>All subjects</Chip>}
                  {found.map((s) => <Chip key={s._id} on={form.subject === s._id} onClick={() => set({ subject: s._id })}>{s.name}</Chip>)}
                </div>
              </Card>

              <Card title="3. Classes" hint={grading ? "Select none to cover all classes." : "Select the classes that sit these papers."}>
                <div className="flex flex-wrap gap-2">
                  {classes.map((c) => <Chip key={c._id} on={form.classes.includes(c._id)} onClick={() => toggle(c._id)}>{c.name}</Chip>)}
                </div>
              </Card>

              {!grading && (
                <Card title="How papers combine">
                  <div className="grid sm:grid-cols-3 gap-2">
                    {Object.entries(METHODS).map(([key, [label, help]]) => (
                      <button key={key} type="button" onClick={() => set({ method: key })}
                        className={`text-left border rounded-xl p-3 text-xs ${form.method === key ? "border-orange-500 bg-orange-50" : "border-slate-200"}`}>
                        <b className="block text-sm">{label}</b><span className="text-slate-500">{help}</span>
                      </button>
                    ))}
                  </div>
                  {form.method === "bestOf" && (
                    <Field label="How many papers count">
                      <input type="number" min="1" className={input} value={form.bestOf ?? ""} onChange={(e) => set({ bestOf: num(e.target.value) })} />
                    </Field>
                  )}
                </Card>
              )}

              <Card title={grading ? "4. Grade bands" : "4. Papers"}>
                {grading && (
                  <>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      Start from an example:
                      {Object.entries(TEMPLATES).map(([label, rows]) => <Chip key={label} onClick={() => set({ bands: rows })}>{label}</Chip>)}
                    </div>
                    <div className="flex h-3 rounded-full overflow-hidden bg-slate-100">
                      {[...sorted].reverse().map((b, i, all) => (
                        <div key={i} title={b.grade} className={COLORS[(all.length - 1 - i) % COLORS.length]}
                          style={{ width: `${Math.max(0, (all[i + 1]?.min ?? 100) - b.min)}%` }} />
                      ))}
                    </div>
                  </>
                )}
                {form[list].map((r, i) => (
                  <div key={i} className="border border-slate-200 rounded-xl p-3 space-y-2">
                    {grading ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <Field label="From %"><input type="number" className={input} value={r.min ?? ""} onChange={(e) => setRow(i, { min: num(e.target.value) })} /></Field>
                        <Field label="Grade"><input className={input} value={r.grade || ""} onChange={(e) => setRow(i, { grade: e.target.value })} /></Field>
                        <Field label="Description"><input className={input} value={r.descriptor || ""} onChange={(e) => setRow(i, { descriptor: e.target.value })} /></Field>
                        <Field label="Points (optional)"><input type="number" className={input} value={r.points ?? ""} onChange={(e) => setRow(i, { points: num(e.target.value) })} /></Field>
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
                <button type="button" onClick={() => set({ [list]: [...form[list], {}] })} className="text-sm font-semibold text-orange-600">
                  + Add {grading ? "band" : "paper"}
                </button>
                {!grading && form.method === "weighted" && (
                  <p className={`text-sm font-bold ${weight === 100 ? "text-emerald-600" : "text-red-600"}`}>Total weighting: {weight}% of 100%</p>
                )}
                {grading && (
                  <Field label="Pass mark %"><input type="number" className={input} value={form.passMark ?? ""} onChange={(e) => set({ passMark: num(e.target.value) })} /></Field>
                )}
              </Card>
            </fieldset>

            <Card title={grading ? "Try a mark" : "Try sample marks"}>
              {grading ? (
                <>
                  <input type="number" min="0" max="100" placeholder="e.g. 68" className={input} value={test} onChange={(e) => setTest(e.target.value)} />
                  {test !== "" && (
                    <p className="text-sm font-bold">
                      {testGrade ? `${test}% → ${testGrade.grade} ${testGrade.descriptor || ""} · ${Number(test) >= form.passMark ? "Pass" : "Below pass mark"}` : "No band covers this mark"}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {form.papers.map((p, i) => (
                      <input key={i} type="number" className={input} placeholder={`${p.name || "Paper"} /${p.maxScore || "?"}`}
                        value={marks[p._id ?? i] ?? ""}
                        onChange={(e) => { setMarks((m) => ({ ...m, [p._id ?? i]: e.target.value })); setPreview(null); }} />
                    ))}
                  </div>
                  <Chip onClick={runPreview}>Calculate</Chip>
                  {preview && <p className="text-sm font-bold">{preview.complete ? `Result: ${preview.percentage}%` : `Incomplete: ${preview.missing.join(", ")}`}</p>}
                </>
              )}
            </Card>

            <div className="sticky bottom-0 bg-white/95 border border-slate-200 rounded-xl p-3 flex flex-wrap justify-end gap-2">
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
