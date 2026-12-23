import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const input = "border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white";
const button = "border border-slate-300 bg-white text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-50";
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const num = (v) => (v === "" ? "" : Number(v));
const EMPTY = { name: "", academicYear: "", classes: [], subject: "", method: "weighted", papers: [], bands: [], passMark: "" };

export default function ExamSetup() {
  const [kind, setKind] = useState("papers");
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [marks, setMarks] = useState({});
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => API.get("/exams/config", { params: { kind } }).then((r) => setItems(r.data.items)).catch(fail),
    [kind]
  );
  useEffect(() => { setItems([]); setForm(null); load(); }, [load]);
  useEffect(() => {
    API.get("/classes").then((r) => setClasses(r.data.classes)).catch(fail);
    API.get("/subjects").then((r) => setSubjects(r.data.subjects)).catch(fail);
  }, []);

  const open = (item) => { setForm({ ...EMPTY, ...item }); setMarks({}); setPreview(null); };
  const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setPreview(null); };
  const list = kind === "papers" ? "papers" : "bands";
  const setRow = (i, key, value) => set(list, form[list].map((r, j) => (j === i ? { ...r, [key]: value } : r)));
  const removeRow = (i) => { set(list, form[list].filter((_, j) => j !== i)); setMarks({}); };
  const moveUp = (i) => {
    const next = [...form.papers];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    set("papers", next);
    setMarks({});
  };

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
    toast.success("Done");
  });
  const remove = () => {
    if (window.confirm("Delete this draft?")) act(async () => { await API.delete(`/exams/config/${form._id}`); setForm(null); });
  };
  const runPreview = () =>
    API.post("/exams/config/preview", { config: { ...form, kind }, marks }).then((r) => setPreview(r.data)).catch(fail);

  const locked = form && form.status && form.status !== "draft";
  const weight = form?.papers.reduce((t, p) => t + (Number(p.weight) || 0), 0);
  const field = (label, child) => <label className="flex flex-col gap-1 text-xs text-slate-500">{label}{child}</label>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[["papers", "Paper structures"], ["grading", "Grading policies"]].map(([k, label]) => (
          <button key={k} onClick={() => setKind(k)} className={`${button} ${kind === k ? "!border-orange-500 text-orange-600" : ""}`}>{label}</button>
        ))}
        <button onClick={() => open({})} className={`${button} ml-auto`}>+ New</button>
      </div>

      <div className="grid lg:grid-cols-3 gap-4 items-start">
        <div className="space-y-2">
          {!items.length && <p className="text-xs text-slate-400">Nothing configured yet.</p>}
          {items.map((it) => (
            <button key={it._id} onClick={() => open(it)} className={`w-full text-left bg-white border rounded-xl p-3 text-xs ${form?._id === it._id ? "border-orange-500" : "border-slate-200"}`}>
              <b className="block">{it.name} · v{it.version}</b>
              <span className="text-slate-500">{it.academicYear} · {it.status}</span>
            </button>
          ))}
        </div>

        {form && (
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <fieldset disabled={locked || busy} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                {field("Name", <input className={input} value={form.name} onChange={(e) => set("name", e.target.value)} />)}
                {field("Academic year", <input className={input} value={form.academicYear} onChange={(e) => set("academicYear", e.target.value)} />)}
                {kind === "papers" && field("Subject", (
                  <select className={input} value={form.subject || ""} onChange={(e) => set("subject", e.target.value)}>
                    <option value="">Choose…</option>
                    {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                ))}
                {kind === "papers" && field("Calculation", (
                  <select className={input} value={form.method} onChange={(e) => set("method", e.target.value)}>
                    <option value="weighted">Weighted papers</option>
                    <option value="total">Total marks</option>
                    <option value="bestOf">Best papers only</option>
                  </select>
                ))}
                {kind === "papers" && form.method === "bestOf" && field("Papers that count", (
                  <input type="number" min={1} className={input} value={form.bestOf ?? ""} onChange={(e) => set("bestOf", num(e.target.value))} />
                ))}
                {kind === "grading" && field("Pass mark", (
                  <input type="number" className={input} value={form.passMark ?? ""} onChange={(e) => set("passMark", num(e.target.value))} />
                ))}
              </div>

              <div className="flex flex-wrap gap-3 text-xs">
                <span className="text-slate-500">Classes{kind === "grading" && " (none = all)"}:</span>
                {classes.map((c) => (
                  <label key={c._id} className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={form.classes.includes(c._id)}
                      onChange={(e) => set("classes", e.target.checked ? [...form.classes, c._id] : form.classes.filter((x) => x !== c._id))}
                    />
                    {c.name}
                  </label>
                ))}
              </div>

              {form[list].map((r, i) => (
                <div key={i} className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                  {kind === "papers" ? (
                    <>
                      {field("Paper", <input className={input} value={r.name || ""} onChange={(e) => setRow(i, "name", e.target.value)} />)}
                      {field("Type", <input list="paper-types" className={`${input} w-28`} value={r.type ?? "Theory"} onChange={(e) => setRow(i, "type", e.target.value)} />)}
                      {field("Max", <input type="number" className={`${input} w-16`} value={r.maxScore ?? ""} onChange={(e) => setRow(i, "maxScore", num(e.target.value))} />)}
                      {form.method === "weighted" && field("Weight %", <input type="number" className={`${input} w-20`} value={r.weight ?? ""} onChange={(e) => setRow(i, "weight", num(e.target.value))} />)}
                      <label className="text-xs flex items-center gap-1">
                        <input type="checkbox" checked={r.required ?? true} onChange={(e) => setRow(i, "required", e.target.checked)} /> Compulsory
                      </label>
                      {i > 0 && <button type="button" onClick={() => moveUp(i)} className="text-xs">↑</button>}
                    </>
                  ) : (
                    <>
                      {field("From %", <input type="number" className={`${input} w-20`} value={r.min ?? ""} onChange={(e) => setRow(i, "min", num(e.target.value))} />)}
                      {field("Grade", <input className={`${input} w-20`} value={r.grade || ""} onChange={(e) => setRow(i, "grade", e.target.value)} />)}
                      {field("Descriptor", <input className={input} value={r.descriptor || ""} onChange={(e) => setRow(i, "descriptor", e.target.value)} />)}
                      {field("Points", <input type="number" className={`${input} w-16`} value={r.points ?? ""} onChange={(e) => setRow(i, "points", num(e.target.value))} />)}
                    </>
                  )}
                  <button type="button" onClick={() => removeRow(i)} className="text-xs text-red-600">Remove</button>
                </div>
              ))}
              <datalist id="paper-types">
                {["Theory", "Practical", "Oral", "Project", "Coursework"].map((t) => <option key={t} value={t} />)}
              </datalist>
              <button type="button" className={button} onClick={() => set(list, [...form[list], {}])}>
                + Add {kind === "papers" ? "paper" : "band"}
              </button>
              {kind === "papers" && form.method === "weighted" && (
                <p className={`text-xs font-bold ${weight === 100 ? "text-emerald-600" : "text-red-600"}`}>Total weighting: {weight}%</p>
              )}
            </fieldset>

            {kind === "papers" && form.papers.length > 0 && (
              <div className="bg-slate-50 rounded-lg p-3 space-y-2">
                <p className="text-xs font-bold">Preview with sample marks</p>
                <div className="flex flex-wrap gap-2">
                  {form.papers.map((p, i) => (
                    <input
                      key={i}
                      type="number"
                      placeholder={`${p.name || "Paper"} /${p.maxScore || "?"}`}
                      className={`${input} w-32`}
                      value={marks[p._id ?? i] ?? ""}
                      onChange={(e) => { setMarks((m) => ({ ...m, [p._id ?? i]: e.target.value })); setPreview(null); }}
                    />
                  ))}
                  <button onClick={runPreview} className={button}>Calculate</button>
                </div>
                {preview && (
                  <p className="text-xs font-bold">
                    {preview.complete ? `Result: ${preview.percentage}%` : `Incomplete ${preview.missing.join(", ")}`}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {!locked && <button disabled={busy} className={button} onClick={() => act(async () => { await save(); toast.success("Draft saved"); })}>Save draft</button>}
              {!locked && <button disabled={busy} className={button} onClick={() => post("activate")}>Activate</button>}
              {!locked && form._id && <button disabled={busy} className={button} onClick={remove}>Delete draft</button>}
              {form._id && <button disabled={busy} className={button} onClick={() => post("duplicate")}>Duplicate / new version</button>}
              {form.status === "active" && <button disabled={busy} className={button} onClick={() => post("archive")}>Archive</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
