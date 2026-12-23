import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import SubjectPapers from "./SubjectPapers";
import { Chip, Card, Confirm } from "./exams/examKit";

const inp = "w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";
const LEVELS = [["primary", "Primary"], ["jss", "JSS"], ["secondary", "Secondary"]];
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const EMPTY = { name: "", code: "", levels: [], isCore: true };

export default function SubjectsTab() {
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [assigned, setAssigned] = useState({ compulsory: [], optional: [] });
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [papersFor, setPapersFor] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const loadBase = async () => {
    const [s, c] = await Promise.allSettled([API.get("/subjects"), API.get("/classes")]);
    if (s.status === "fulfilled") setSubjects(s.value.data.subjects);
    else toast.error("Failed to load subjects");
    if (c.status === "fulfilled") setClasses(c.value.data.classes);
    setLoading(false);
  };
  useEffect(() => { loadBase(); }, []);

  const loadAssigned = async (classId) => {
    if (!classId) return setAssigned({ compulsory: [], optional: [] });
    try {
      const res = await API.get("/class-subjects", { params: { classId } });
      setAssigned({
        compulsory: (res.data.compulsory || []).filter((a) => a.subject),
        optional: (res.data.optional || []).filter((a) => a.subject),
      });
    } catch (err) {
      fail(err);
    }
  };
  useEffect(() => { loadAssigned(selected); }, [selected]);

  const set = (change) => setForm((f) => ({ ...f, ...change }));
  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.post("/subjects", form);
      toast.success("Subject created");
      setForm(EMPTY);
      loadBase();
    } catch (err) {
      fail(err);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (yes) => {
    const subject = deleting;
    setDeleting(null);
    if (!yes) return;
    try {
      await API.delete(`/subjects/${subject._id}`);
      toast.success("Subject deleted");
      loadBase();
      loadAssigned(selected);
    } catch (err) {
      fail(err);
    }
  };

  const change = async (request) => {
    try {
      await request();
      loadAssigned(selected);
    } catch (err) {
      fail(err);
    }
  };
  const assign = (subjectId, isCompulsory) =>
    change(() => API.post("/class-subjects", { classId: selected, subjectId, isCompulsory }));
  const unassign = (id) => change(() => API.delete(`/class-subjects/${id}`));

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return subjects.filter((s) => s.name.toLowerCase().includes(q) || (s.code || "").toLowerCase().includes(q));
  }, [subjects, search]);

  const used = new Set([...assigned.compulsory, ...assigned.optional].map((a) => a.subject._id));
  const free = subjects.filter((s) => !used.has(s._id));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Subjects</h2>
        <p className="text-xs text-slate-500">Add subjects, set their papers, then choose what each class takes</p>
      </div>

      <Card title="Add subject">
        <form onSubmit={create} className="space-y-3">
          <div className="grid md:grid-cols-3 gap-3">
            <input required className={`${inp} md:col-span-2`} placeholder="Subject name, e.g. Mathematics" value={form.name} onChange={(e) => set({ name: e.target.value })} />
            <input className={inp} placeholder="Code, e.g. MAT" value={form.code} onChange={(e) => set({ code: e.target.value })} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {LEVELS.map(([key, label]) => (
              <Chip key={key} on={form.levels.includes(key)}
                onClick={() => set({ levels: form.levels.includes(key) ? form.levels.filter((l) => l !== key) : [...form.levels, key] })}>
                {label}
              </Chip>
            ))}
            <Chip on={form.isCore} onClick={() => set({ isCore: !form.isCore })}>{form.isCore ? "Core subject" : "Elective"}</Chip>
            <button type="submit" disabled={saving} className="ml-auto bg-orange-500 text-white text-xs font-bold px-4 py-2 rounded-full disabled:opacity-60">
              {saving ? "Saving…" : "Add subject"}
            </button>
          </div>
        </form>
      </Card>

      <Card title={`All subjects (${subjects.length})`}>
        <input className={inp} placeholder="Search subject or code…" value={search} onChange={(e) => setSearch(e.target.value)} />
        {loading && <p className="text-xs text-slate-400">Loading…</p>}
        {!loading && !filtered.length && <p className="text-xs text-slate-400">No subjects found.</p>}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((s) => (
            <div key={s._id} className="border border-slate-200 rounded-xl p-3 space-y-2">
              <div className="flex justify-between gap-2">
                <p className="font-bold text-sm">{s.name} <span className="font-mono text-xs text-slate-400">{s.code}</span></p>
                <button onClick={() => setDeleting(s)} className="text-slate-400 hover:text-red-600"><i className="fa-solid fa-trash text-xs" /></button>
              </div>
              <p className="text-xs text-slate-500">
                {[s.isCore ? "Core" : "Elective", ...LEVELS.filter(([k]) => s.levels.includes(k)).map(([, label]) => label)].join(" · ")}
              </p>
              <button onClick={() => setPapersFor(s)} className="text-xs font-semibold text-orange-600">Set up papers →</button>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Class subjects" hint="Choose which subjects a class takes, and which are optional">
        <div className="flex flex-wrap gap-2">
          {classes.map((c) => <Chip key={c._id} on={selected === c._id} onClick={() => setSelected(c._id)}>{c.name}</Chip>)}
        </div>
        {selected && (
          <div className="grid md:grid-cols-2 gap-4">
            <Assigned title="Compulsory" items={assigned.compulsory} onRemove={unassign} />
            <Assigned title="Optional" items={assigned.optional} onRemove={unassign} />
            <div className="md:col-span-2 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              {!free.length && <p className="text-xs text-slate-400">Every subject is already assigned.</p>}
              {free.map((s) => (
                <div key={s._id} className="flex items-center gap-2 border border-slate-200 rounded-full px-3 py-1.5 text-xs">
                  <span>{s.name}</span>
                  <button onClick={() => assign(s._id, true)} className="font-bold text-orange-600">+ Compulsory</button>
                  <button onClick={() => assign(s._id, false)} className="font-bold text-slate-500">+ Optional</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {papersFor && <SubjectPapers subject={papersFor} classes={classes} onClose={() => setPapersFor(null)} />}
      {deleting && <Confirm message={`Delete "${deleting.name}"? It will be removed from every class.`} onAnswer={remove} />}
    </div>
  );
}

function Assigned({ title, items, onRemove }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-bold text-slate-500 uppercase">{title} ({items.length})</p>
      {!items.length && <p className="text-xs text-slate-400">None yet</p>}
      <div className="flex flex-wrap gap-2">
        {items.map((a) => <Chip key={a._id} on onClick={() => onRemove(a._id)}>{a.subject.name} ✕</Chip>)}
      </div>
    </div>
  );
}
