// src/components/admin/staff/TeachingLoadModal.jsx
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const inp =
  "w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500 disabled:bg-slate-100 disabled:text-slate-400";

const streamNames = (c) => (c?.streams || []).map((s) => (typeof s === "string" ? s : s.name));

export default function TeachingLoadModal({ staff, onClose, onSaved }) {
  const teacherId = staff.teacher.id;

  const [classes, setClasses] = useState([]);
  const [rows, setRows] = useState(null); // null = still loading
  const [curriculum, setCurriculum] = useState({}); // classId -> [{ _id, name }]
  const [classTeacherOf, setClassTeacherOf] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadCurriculum = useCallback(async (classId) => {
    if (!classId) return;
    try {
      const res = await API.get("/class-subjects", { params: { classId } });
      const list = [...res.data.compulsory, ...res.data.optional].map((r) => r.subject).filter(Boolean);
      setCurriculum((prev) => ({ ...prev, [classId]: list }));
    } catch {
      setCurriculum((prev) => ({ ...prev, [classId]: [] }));
    }
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([API.get(`/teachers/${teacherId}/assignments`), API.get("/classes")])
      .then(([a, c]) => {
        if (!alive) return;
        setClasses(c.data.classes);
        setClassTeacherOf(a.data.classTeacherOf);
        const initial = a.data.assignments.map((x) => ({
          classId: x.class._id,
          subjectId: x.subject._id,
          stream: x.stream || "",
        }));
        setRows(initial);
        [...new Set(initial.map((r) => r.classId))].forEach(loadCurriculum);
      })
      .catch((err) => alive && setError(err.response?.data?.message || "Failed to load teaching load"));
    return () => { alive = false; };
  }, [teacherId, loadCurriculum]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const updateRow = (i, patch) => setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const changeClass = (i, classId) => {
    updateRow(i, { classId, subjectId: "", stream: "" });
    if (classId && !curriculum[classId]) loadCurriculum(classId);
  };

  const save = async () => {
    setError("");
    if (rows.some((r) => !r.classId || !r.subjectId)) {
      return setError("Choose a class and a subject for every row (or remove the empty ones)");
    }
    setSaving(true);
    try {
      await API.put(`/teachers/${teacherId}/assignments`, { assignments: rows });
      toast.success("Teaching load saved");
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save teaching load");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl p-6 border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold">Teaching load</h3>
            <p className="text-xs text-slate-500">
              {staff.fullName} · {staff.teacher.staffId} — which subjects they teach, and in which classes.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2 mb-4">
            <i className="fa-solid fa-circle-exclamation mr-1.5" />{error}
          </div>
        )}

        {rows === null ? (
          !error && <p className="text-sm text-slate-400 py-8 text-center">Loading…</p>
        ) : (
          <>
            {classTeacherOf?.class?.name && (
              <p className="text-[11px] bg-orange-50 text-orange-700 rounded-lg px-3 py-2 mb-4">
                <i className="fa-solid fa-star mr-1.5" />
                Class teacher of <b>{classTeacherOf.class.name}{classTeacherOf.stream ? ` ${classTeacherOf.stream}` : ""}</b>
                {" "}(set in the Classes tab).
              </p>
            )}

            {rows.length === 0 ? (
              <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-4 py-6 text-center">
                No subjects assigned yet. Without at least one, this teacher can't enter marks.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="hidden sm:grid grid-cols-[1fr_1fr_130px_20px] gap-2 text-[10px] font-bold uppercase text-slate-500">
                  <span>Class</span><span>Subject</span><span>Stream</span><span />
                </div>
                {rows.map((r, i) => {
                  const cls = classes.find((c) => c._id === r.classId);
                  const streams = streamNames(cls);
                  const subjects = curriculum[r.classId];
                  return (
                    <div key={i} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_130px_20px] gap-2 items-center bg-slate-50 sm:bg-transparent rounded-lg p-3 sm:p-0">
                      <select value={r.classId} onChange={(e) => changeClass(i, e.target.value)} className={inp}>
                        <option value="">Select class…</option>
                        {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                      </select>

                      <select
                        value={r.subjectId}
                        disabled={!r.classId || !subjects}
                        onChange={(e) => updateRow(i, { subjectId: e.target.value })}
                        className={inp}
                      >
                        <option value="">
                          {!r.classId ? "Pick a class first" : !subjects ? "Loading…" : subjects.length === 0 ? "No subjects on this class" : "Select subject…"}
                        </option>
                        {(subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                      </select>

                      {streams.length > 0 ? (
                        <select value={r.stream} onChange={(e) => updateRow(i, { stream: e.target.value })} className={inp}>
                          <option value="">All streams</option>
                          {streams.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      ) : (
                        <span className="text-[11px] text-slate-400">{r.classId ? "No streams" : "—"}</span>
                      )}

                      <button
                        type="button"
                        onClick={() => setRows((p) => p.filter((_, idx) => idx !== i))}
                        title="Remove"
                        className="text-slate-400 hover:text-red-600 justify-self-end"
                      >
                        <i className="fa-solid fa-trash text-xs" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setRows((p) => [...p, { classId: "", subjectId: "", stream: "" }])}
              className="mt-3 text-[11px] font-semibold text-orange-600 hover:text-orange-700"
            >
              + Add class &amp; subject
            </button>

            <p className="text-[10px] text-slate-400 mt-4">
              Only subjects on a class's subject list (Subjects tab) can be assigned. Only one teacher can teach a subject in a given class and stream.
            </p>

            <div className="flex justify-end gap-2 pt-4 mt-4 border-t border-slate-200">
              <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">
                Cancel
              </button>
              <button type="button" onClick={save} disabled={saving} className="px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-lg disabled:opacity-60">
                {saving ? "Saving…" : "Save teaching load"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
