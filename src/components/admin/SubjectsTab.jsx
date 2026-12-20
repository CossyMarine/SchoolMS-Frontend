// src/components/admin/SubjectsTab.jsx
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const card = "bg-white rounded-xl border border-slate-200";
const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";
const field =
  "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";

const LEVELS = [
  ["primary", "Primary"],
  ["jss", "JSS"],
  ["secondary", "Secondary"],
];
const LEVEL_STYLES = {
  primary: "bg-orange-50 text-orange-600",
  jss: "bg-blue-50 text-blue-600",
  secondary: "bg-slate-100 text-slate-600",
};

export default function SubjectsTab() {
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [selectedClass, setSelectedClass] = useState("");
  const [assignments, setAssignments] = useState({ compulsory: [], optional: [] });

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [levels, setLevels] = useState([]);
  const [isCore, setIsCore] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadBase = async () => {
    const [s, c] = await Promise.allSettled([API.get("/subjects"), API.get("/classes")]);
    if (s.status === "fulfilled") setSubjects(s.value.data.subjects);
    else toast.error("Failed to load subjects");
    if (c.status === "fulfilled") setClasses(c.value.data.classes);
    setLoading(false);
  };
  useEffect(() => { loadBase(); }, []);

  const loadAssignments = async (classId) => {
    if (!classId) return setAssignments({ compulsory: [], optional: [] });
    try {
      const res = await API.get("/class-subjects", { params: { classId } });
      // ignore orphaned rows whose subject has since been deleted
      setAssignments({
        compulsory: (res.data.compulsory || []).filter((a) => a.subject),
        optional: (res.data.optional || []).filter((a) => a.subject),
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load class subjects");
    }
  };
  useEffect(() => { loadAssignments(selectedClass); }, [selectedClass]);

  const toggleLevel = (lvl) =>
    setLevels((prev) => (prev.includes(lvl) ? prev.filter((l) => l !== lvl) : [...prev, lvl]));

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.post("/subjects", { name, code, levels, isCore });
      toast.success("Subject created");
      setName(""); setCode(""); setLevels([]); setIsCore(true);
      loadBase();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create subject");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSubject = async (s) => {
    if (!confirm(`Delete “${s.name}” entirely? It will also be removed from every class.`)) return;
    try {
      await API.delete(`/subjects/${s._id}`);
      toast.success("Subject deleted");
      loadBase();
      loadAssignments(selectedClass);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete subject");
    }
  };

  const assignedSubjectIds = new Set(
    [...assignments.compulsory, ...assignments.optional].map((a) => a.subject._id)
  );

  const assign = async (subjectId, isCompulsory) => {
    try {
      await API.post("/class-subjects", { classId: selectedClass, subjectId, isCompulsory });
      loadAssignments(selectedClass);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to assign subject");
    }
  };

  const unassign = async (assignmentId) => {
    try {
      await API.delete(`/class-subjects/${assignmentId}`);
      loadAssignments(selectedClass);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove subject");
    }
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return q
      ? subjects.filter((s) => s.name.toLowerCase().includes(q) || (s.code || "").toLowerCase().includes(q))
      : subjects;
  }, [subjects, search]);

  const selectedClassName = classes.find((c) => c._id === selectedClass)?.name;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Subjects</h2>
        <p className="text-xs text-slate-500">Define subjects, then choose which ones each class takes</p>
      </div>

      {/* add subject */}
      <form onSubmit={handleCreateSubject} className={`${card} p-5 space-y-4`}>
        <h3 className="font-bold text-sm">Add subject</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className={lbl}>Subject name</label>
            <input required placeholder="e.g. Mathematics" value={name} onChange={(e) => setName(e.target.value)} className={inp} />
          </div>
          <div>
            <label className={lbl}>Code</label>
            <input placeholder="e.g. MAT" value={code} onChange={(e) => setCode(e.target.value)} className={inp} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-bold uppercase text-slate-600">Offered at</span>
            {LEVELS.map(([key, label]) => (
              <label key={key} className="flex items-center gap-1.5 text-xs text-slate-700">
                <input type="checkbox" className="accent-orange-500" checked={levels.includes(key)} onChange={() => toggleLevel(key)} />
                {label}
              </label>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-xs text-slate-700">
            <input type="checkbox" className="accent-orange-500" checked={isCore} onChange={(e) => setIsCore(e.target.checked)} />
            Core subject (compulsory by default)
          </label>
          <button
            type="submit"
            disabled={saving}
            className="ml-auto bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-4 py-2 rounded-lg disabled:opacity-60"
          >
            {saving ? "Saving…" : "Add subject"}
          </button>
        </div>
      </form>

      {/* subject list */}
      <div className={`${card} overflow-hidden`}>
        <div className="p-3 flex flex-wrap gap-2 items-center justify-between border-b border-slate-200">
          <h3 className="font-bold text-sm px-2">All subjects <span className="text-slate-400 font-normal">({subjects.length})</span></h3>
          <div className="relative w-full sm:w-64">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search subject or code..." className={`${field} w-full pl-9`} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Subject</th>
                <th className="px-5 py-3">Code</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Levels</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Loading…</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500 text-sm">
                    <i className="fa-solid fa-book-open text-2xl text-slate-300 mb-2 block" />
                    {subjects.length === 0 ? "No subjects yet — add your first one above." : "No subjects match your search."}
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold">{s.name}</td>
                    <td className="px-5 py-3 font-mono text-slate-600">{s.code || "—"}</td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${s.isCore ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                        {s.isCore ? "Core" : "Elective"}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      {s.levels.length === 0 ? (
                        "—"
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {s.levels.map((l) => (
                            <span key={l} className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${LEVEL_STYLES[l] || "bg-slate-100 text-slate-600"}`}>
                              {l === "jss" ? "JSS" : l.charAt(0).toUpperCase() + l.slice(1)}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => handleDeleteSubject(s)} title="Delete subject" className="text-slate-400 hover:text-red-600">
                        <i className="fa-solid fa-trash" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* class subject settings */}
      <div className={`${card} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h3 className="font-bold text-sm">Class subject settings</h3>
            <p className="text-xs text-slate-500">Choose which subjects a class takes, and which are optional</p>
          </div>
          <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} className={`${field} ml-auto`}>
            <option value="">Select a class…</option>
            {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </div>

        {!selectedClass ? (
          <p className="text-xs text-slate-400 py-6 text-center">Pick a class to manage its subjects.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <AssignedList title="Compulsory" items={assignments.compulsory} onRemove={unassign} />
            <AssignedList title="Optional" items={assignments.optional} onRemove={unassign} />

            <div className="md:col-span-2 pt-4 border-t border-slate-100">
              <p className="text-[11px] font-bold text-slate-500 uppercase mb-2">
                Add to {selectedClassName}
              </p>
              {subjects.filter((s) => !assignedSubjectIds.has(s._id)).length === 0 ? (
                <p className="text-xs text-slate-400">Every subject is already assigned to this class.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {subjects
                    .filter((s) => !assignedSubjectIds.has(s._id))
                    .map((s) => (
                      <div key={s._id} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                        <span className="text-xs font-medium">{s.name}</span>
                        <button type="button" onClick={() => assign(s._id, true)} className="text-[10px] font-bold text-orange-600 hover:text-orange-700">
                          + Compulsory
                        </button>
                        <button type="button" onClick={() => assign(s._id, false)} className="text-[10px] font-bold text-slate-500 hover:text-slate-700">
                          + Optional
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function AssignedList({ title, items, onRemove }) {
  return (
    <div>
      <h4 className="text-[11px] font-bold text-slate-500 uppercase mb-2">
        {title} <span className="text-slate-400">({items.length})</span>
      </h4>
      {items.length === 0 ? (
        <p className="text-xs text-slate-400 italic">None yet</p>
      ) : (
        <div className="space-y-1.5">
          {items.map((a) => (
            <div key={a._id} className="flex items-center justify-between px-3 py-2 bg-slate-50 rounded-lg text-xs">
              <span className="font-medium">{a.subject.name}</span>
              <button onClick={() => onRemove(a._id)} title="Remove from class" className="text-slate-400 hover:text-red-600">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
