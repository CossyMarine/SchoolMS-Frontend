import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Chip, Confirm } from "./exams/examKit";

const input = "w-full border border-slate-200 rounded-lg px-3 py-2 text-xs";
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const METHODS = [["weighted", "Weighted"], ["total", "Total marks"], ["average", "Average"], ["bestOf", "Best papers"]];
const TYPES = ["Theory", "Practical", "Oral", "Project", "Coursework", "Assignment", "Presentation"];
const paper = (n) => ({ name: `Paper ${n}`, type: "Theory", maxScore: 100, weight: "", required: true, active: true });

export default function SubjectPapers({ subject, classes, onClose }) {
  const [years, setYears] = useState([]);
  const [year, setYear] = useState("");
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => API.get("/exams/config", { params: { kind: "papers" } }).then((r) => setItems(r.data.items)).catch(fail),
    []
  );
  useEffect(() => {
    load();
    API.get("/school-config").then((r) => {
      const list = r.data.school.academicYears || [];
      setYears(list);
      setYear(list.find((y) => y.isCurrent)?.year || list[0]?.year || "");
    }).catch(fail);
  }, [load]);

  const active = items.filter((i) => i.status === "active" && i.academicYear === year && String(i.subject) === subject._id);
  const taken = new Set(active.filter((i) => i._id !== form?._id).flatMap((i) => i.classes));
  const set = (change) => setForm((f) => ({ ...f, ...change }));
  const setPaper = (i, change) => set({ papers: form.papers.map((p, j) => (j === i ? { ...p, ...change } : p)) });
  const move = (i, step) => {
    const next = [...form.papers];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    set({ papers: next });
  };
  const live = (form?.papers || []).filter((p) => p.active !== false);
  const shareEqually = () => {
    const each = Math.floor(100 / live.length);
    let first = true;
    set({
      papers: form.papers.map((p) => {
        if (p.active === false) return p;
        const weight = first ? 100 - each * (live.length - 1) : each;
        first = false;
        return { ...p, weight };
      }),
    });
  };

  const save = async () => {
    setBusy(true);
    try {
      await API.post("/exams/config/apply", {
        ...form,
        subject: subject._id,
        academicYear: year,
        bestOf: form.method === "bestOf" ? form.bestOf : "",
        papers: form.papers.map((p) => ({ ...p, maxScore: Number(p.maxScore), weight: Number(p.weight) || 0 })),
      });
      toast.success("Papers saved");
      setForm(null);
      await load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (yes) => {
    const item = removing;
    setRemoving(null);
    if (!yes) return;
    try { await API.post(`/exams/config/${item._id}/archive`); await load(); } catch (err) { fail(err); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 max-h-[92vh] overflow-y-auto space-y-4">
        <div className="flex justify-between">
          <h3 className="font-bold text-lg">{subject.name} papers</h3>
          <button onClick={onClose} aria-label="Close" className="text-slate-400"><i className="fa-solid fa-xmark text-xl" /></button>
        </div>
        <div className="flex flex-wrap gap-2">
          {years.map((y) => <Chip key={y.year} on={y.year === year} onClick={() => { setYear(y.year); setForm(null); }}>{y.year}</Chip>)}
        </div>

        {!form ? (
          <>
            {!active.length && <p className="text-xs text-slate-500">No papers yet. Exams record a single mark for this subject.</p>}
            {active.map((i) => (
              <div key={i._id} className="border border-slate-200 rounded-xl p-3 text-xs space-y-2">
                <p className="font-bold">{i.name} · {i.classes.map((id) => classes.find((c) => c._id === id)?.name).join(", ")}</p>
                <p className="text-slate-500">{i.papers.filter((p) => p.active !== false).map((p) => `${p.name} /${p.maxScore}`).join(" · ")}</p>
                <div className="flex gap-3 font-semibold">
                  <button onClick={() => setForm({ ...i, bestOf: i.bestOf || 1 })} className="text-orange-600">Edit</button>
                  <button onClick={() => setRemoving(i)} className="text-red-600">Archive</button>
                </div>
              </div>
            ))}
            <Chip on disabled={!year} onClick={() => setForm({ name: `${subject.name} papers`, classes: [], method: "weighted", bestOf: 1, outOf: 100, papers: [paper(1), paper(2)] })}>+ Set up papers</Chip>
          </>
        ) : (
          <div className="space-y-3">
            <label className="block text-xs">Name<input className={input} value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
            <div className="flex flex-wrap gap-2">
              {classes.map((c) => (
                <Chip key={c._id} disabled={taken.has(c._id)} on={form.classes.includes(c._id)}
                  onClick={() => set({ classes: form.classes.includes(c._id) ? form.classes.filter((x) => x !== c._id) : [...form.classes, c._id] })}>
                  {c.name}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {METHODS.map(([key, label]) => <Chip key={key} on={form.method === key} onClick={() => set({ method: key })}>{label}</Chip>)}
            </div>
            {form.method === "bestOf" && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                Count the best
                {live.map((_, i) => <Chip key={i} on={form.bestOf === i + 1} onClick={() => set({ bestOf: i + 1 })}>{i + 1}</Chip>)}
              </div>
            )}
            <label className="block text-xs">Subject total<input type="number" min="1" className={input} value={form.outOf ?? ""} onChange={(e) => set({ outOf: e.target.value === "" ? "" : Number(e.target.value) })} /></label>

            {form.papers.map((p, i) => (
              <div key={p._id || i} className="border border-slate-200 rounded-xl p-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs">Name<input className={input} value={p.name} onChange={(e) => setPaper(i, { name: e.target.value })} /></label>
                  <label className="text-xs">Type<input list="subject-paper-types" className={input} value={p.type || ""} onChange={(e) => setPaper(i, { type: e.target.value })} /></label>
                  <label className="text-xs">Out of<input type="number" min="1" className={input} value={p.maxScore} onChange={(e) => setPaper(i, { maxScore: e.target.value })} /></label>
                  {form.method === "weighted" && (
                    <label className="text-xs">Weight %<input type="number" min="1" className={input} value={p.weight} onChange={(e) => setPaper(i, { weight: e.target.value })} /></label>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  <Chip on={p.required !== false} onClick={() => setPaper(i, { required: p.required === false })}>{p.required === false ? "Optional" : "Compulsory"}</Chip>
                  <Chip on={p.active !== false} onClick={() => { setPaper(i, { active: p.active === false }); set({ bestOf: 1 }); }}>{p.active === false ? "Inactive" : "Active"}</Chip>
                  <Chip disabled={i === 0} onClick={() => move(i, -1)}>↑</Chip>
                  <Chip disabled={i === form.papers.length - 1} onClick={() => move(i, 1)}>↓</Chip>
                  {form.papers.length > 1 && <Chip onClick={() => set({ papers: form.papers.filter((_, j) => j !== i), bestOf: 1 })}>Remove</Chip>}
                </div>
              </div>
            ))}
            <datalist id="subject-paper-types">{TYPES.map((t) => <option key={t} value={t} />)}</datalist>
            <div className="flex gap-2">
              <Chip onClick={() => set({ papers: [...form.papers, paper(form.papers.length + 1)] })}>+ Add paper</Chip>
              {form.method === "weighted" && live.length > 0 && <Chip onClick={shareEqually}>Share weights equally</Chip>}
            </div>
            <div className="flex justify-end gap-2">
              <Chip onClick={() => setForm(null)}>Cancel</Chip>
              <Chip on disabled={busy} onClick={save}>{busy ? "Saving…" : "Save papers"}</Chip>
            </div>
          </div>
        )}
      </div>
      {removing && <Confirm message="Archive these papers? Exams already created keep them." onAnswer={remove} />}
    </div>
  );
}
