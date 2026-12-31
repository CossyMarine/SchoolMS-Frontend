// src/components/admin/reports/ReportCardsTab.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { printHTML } from "../../../utils/printDoc";
import { reportCardHTML } from "../../../utils/reportCardPrint";

const card = "bg-white rounded-xl border border-slate-200";
const field =
  "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";
const BATCH = 5; // report cards fetched in parallel when printing a whole class
const SAVE_CHUNK = 100; // remarks per save request (the API accepts up to 200)

const gradeTone = (passed) =>
  passed == null ? "bg-slate-100 text-slate-700" : passed ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700";

export default function ReportCardsTab() {
  const [exams, setExams] = useState([]);
  const [school, setSchool] = useState(null);
  const [examId, setExamId] = useState("");
  const [data, setData] = useState(null); // GET /exams/:id/summary
  const [classId, setClassId] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [error, setError] = useState("");

  const [preview, setPreview] = useState(null); // the student row being previewed
  const [remarks, setRemarks] = useState({}); // studentId -> current remark text (saved or being edited)
  const [savedRemarks, setSavedRemarks] = useState({}); // studentId -> remark as stored on the server
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total } while a print run is being prepared

  /* exams that have marks, plus school details for the header */
  useEffect(() => {
    Promise.all([API.get("/exams"), API.get("/school-config")])
      .then(([examsRes, configRes]) => {
        const list = examsRes.data.exams.filter((e) => (e.stats?.resultsCount || 0) > 0);
        setExams(list);
        setSchool(configRes.data.school);
        const pick = list.find((e) => e.status === "approved") || list[0]; // newest approved first
        if (pick) setExamId(pick._id);
      })
      .catch((err) => toast.error(err.response?.data?.message || "Failed to load exams"))
      .finally(() => setLoading(false));
  }, []);

  /* class rankings for the chosen exam */
  useEffect(() => {
    setRemarks({});
    setSavedRemarks({});
    if (!examId) {
      setData(null);
      return;
    }
    let alive = true;
    setLoadingSummary(true);
    setError("");
    API.get(`/exams/${examId}/summary`, { timeout: 30000 })
      .then((res) => {
        if (!alive) return;
        setData(res.data);
        setClassId((prev) => (res.data.classes.some((c) => c.id === prev) ? prev : res.data.classes[0]?.id || ""));
      })
      .catch((err) => {
        if (!alive) return;
        setData(null);
        setError(err.response?.data?.message || "Failed to load results");
      })
      .finally(() => alive && setLoadingSummary(false));
    return () => {
      alive = false;
    };
  }, [examId]);

  const cls = data?.classes.find((c) => c.id === classId);
  const exam = data?.exam;
  const ready = !!data && String(data.exam._id) === examId; // summary belongs to the selected exam

  /* saved remarks for the selected class */
  useEffect(() => {
    if (!ready || !classId) return;
    let alive = true;
    API.get(`/exams/${examId}/class/${classId}/remarks`)
      .then((res) => {
        if (!alive) return;
        const map = Object.fromEntries(res.data.remarks.map((r) => [r.studentId, r.remark]));
        setSavedRemarks((prev) => ({ ...prev, ...map }));
        setRemarks((prev) => ({ ...map, ...prev })); // unsaved edits win over the server copy
      })
      .catch(() => {}); // remarks are optional — suggested ones are used if these can't be loaded
    return () => {
      alive = false;
    };
  }, [ready, examId, classId]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (cls?.students || []).filter(
      (s) => !q || s.name.toLowerCase().includes(q) || s.admissionNumber.toLowerCase().includes(q)
    );
  }, [cls, search]);

  const stats = useMemo(() => {
    const list = cls?.students || [];
    if (!list.length) return null;
    const judged = list.filter((s) => s.passed != null);
    return {
      count: list.length,
      mean: cls.mean,
      top: list[0],
      pass: judged.length ? Math.round((judged.filter((s) => s.passed).length / judged.length) * 100) : null,
    };
  }, [cls]);

  const fetchCard = useCallback(
    async (studentId) => (await API.get(`/exams/${examId}/student/${studentId}`)).data,
    [examId]
  );

  const buildHTML = (row, cardData, remark) =>
    reportCardHTML({
      school,
      exam,
      gradingSystem: data.gradingSystem,
      student: {
        name: row.name,
        admissionNumber: row.admissionNumber,
        className: cls.name,
        rank: row.rank,
        size: cls.students.length,
        mean: row.mean,
        grade: row.grade,
      },
      card: cardData,
      subjectMeans: Object.fromEntries(cls.subjects.map((s) => [String(s.id), s.mean])),
      remark: remark ?? (row.suggestedRemark || ""),
    });

  /* ---- saving remarks ---- */

  // entries: [{ studentId, remark }] — saved in chunks, then mirrored into local state
  const persistRemarks = async (entries) => {
    for (let i = 0; i < entries.length; i += SAVE_CHUNK) {
      await API.put(`/exams/${examId}/remarks`, { classId, remarks: entries.slice(i, i + SAVE_CHUNK) });
    }
    const map = Object.fromEntries(entries.map((e) => [e.studentId, e.remark]));
    setSavedRemarks((prev) => ({ ...prev, ...map }));
    setRemarks((prev) => ({ ...prev, ...map }));
  };

  const saveOne = async (row) => {
    const text = (remarks[row.id] ?? (row.suggestedRemark || "")).trim();
    setSaving(true);
    try {
      await persistRemarks([{ studentId: row.id, remark: text }]);
      toast.success(text ? "Remark saved" : "Remark removed");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save remark");
    } finally {
      setSaving(false);
    }
  };

  // saves the suggested (or already edited) remark for every student who has none stored yet
  const saveMissing = async () => {
    const todo = cls.students.filter((s) => !savedRemarks[s.id]);
    if (!todo.length) return toast.info("Every student already has a saved remark");
    if (!confirm(`Save a remark for ${todo.length} student${todo.length === 1 ? "" : "s"} who don't have one yet?\n\nSuggested remarks are taken from your grading policy. You can still edit them one by one.`)) return;
    const entries = todo
      .map((s) => ({ studentId: s.id, remark: (remarks[s.id] ?? (s.suggestedRemark || "")).trim() }))
      .filter((e) => e.remark);
    setSaving(true);
    try {
      await persistRemarks(entries);
      toast.success(`Saved ${entries.length} remark${entries.length === 1 ? "" : "s"}`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save remarks");
    } finally {
      setSaving(false);
    }
  };

  /* ---- printing ---- */

  const printList = async (list) => {
    if (!list.length || progress) return;
    setProgress({ done: 0, total: list.length });
    const pages = [];
    let failed = 0;
    for (let i = 0; i < list.length; i += BATCH) {
      const batch = list.slice(i, i + BATCH);
      const got = await Promise.all(
        batch.map(async (row) => {
          try {
            return buildHTML(row, await fetchCard(row.id), remarks[row.id]);
          } catch {
            failed++;
            return "";
          }
        })
      );
      pages.push(...got); // Promise.all keeps rank order
      setProgress({ done: Math.min(i + BATCH, list.length), total: list.length });
    }
    setProgress(null);
    if (failed) toast.warn(`${failed} report card${failed === 1 ? "" : "s"} couldn't be loaded and ${failed === 1 ? "was" : "were"} skipped`);
    const html = pages.filter(Boolean).join("");
    if (html) printHTML(html);
  };

  const noExams = !loading && exams.length === 0;
  const missing = cls ? Math.max(0, cls.activeStudents - cls.students.length) : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Report Cards</h2>
          <p className="text-xs text-slate-500">Preview, save remarks and print term report cards for a whole class</p>
        </div>
        {cls && cls.students.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={saveMissing}
              disabled={saving || !!progress}
              className="flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 text-xs font-semibold px-4 py-2 rounded-lg"
            >
              <i className={`fa-solid ${saving ? "fa-spinner fa-spin" : "fa-comment-dots"} text-orange-500`} />
              Save missing remarks
            </button>
            {rows.length > 0 && (
              <button
                onClick={() => printList(rows)}
                disabled={!!progress}
                className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-lg"
              >
                <i className={`fa-solid ${progress ? "fa-spinner fa-spin" : "fa-print"}`} />
                {progress ? `Preparing ${progress.done}/${progress.total}…` : `Print ${rows.length} report card${rows.length === 1 ? "" : "s"}`}
              </button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className={`${card} p-10 text-center text-sm text-slate-400`}>Loading…</div>
      ) : noExams ? (
        <div className={`${card} p-10 text-center text-sm text-slate-500`}>
          <i className="fa-solid fa-file-circle-xmark text-3xl text-slate-300 mb-2 block" />
          No exam has marks yet. Report cards appear here once teachers have entered results.
        </div>
      ) : (
        <>
          {/* filters */}
          <div className={`${card} p-3 flex flex-wrap gap-2 items-center`}>
            <select value={examId} onChange={(e) => setExamId(e.target.value)} className={`${field} min-w-[220px]`}>
              {exams.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.name} · {e.academicYear} {e.term}
                  {e.status === "approved" ? "" : " (not approved)"}
                </option>
              ))}
            </select>
            <select value={classId} onChange={(e) => setClassId(e.target.value)} className={field} disabled={!data}>
              {(data?.classes || []).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div className="relative flex-1 min-w-[180px]">
              <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
              <input
                type="text"
                placeholder="Search name or admission no..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`${field} w-full pl-9`}
              />
            </div>
          </div>

          {exam && exam.status !== "approved" && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg px-4 py-3">
              <i className="fa-solid fa-triangle-exclamation mr-1.5" />
              This exam isn't approved yet. Parents can't see these results, and cards printed now are marked <b>PROVISIONAL</b> with no subject positions. Approve the exam under <b>Exam Results</b> first for final cards.
            </div>
          )}

          {error && <div className={`${card} p-6 text-center text-sm text-red-600`}>{error}</div>}

          {loadingSummary && !data ? (
            <div className={`${card} p-10 text-center text-sm text-slate-400`}>Loading class results…</div>
          ) : (
            cls && (
              <>
                {/* KPIs */}
                {stats && (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <Kpi label="Students with results" value={stats.count} hint={missing ? `${missing} more have no marks yet` : "All active students"} />
                    <Kpi label="Class mean" value={stats.mean === null ? "—" : `${stats.mean}%`} tone="text-orange-600" />
                    <Kpi label="Top student" value={stats.top.mean == null ? stats.top.grade || "—" : `${stats.top.mean}%`} hint={stats.top.name} tone="text-emerald-600" />
                    <Kpi label="Pass rate" value={stats.pass == null ? "—" : `${stats.pass}%`} />
                  </div>
                )}

                {/* table */}
                <div className={`${card} overflow-hidden`}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                        <tr>
                          <th className="px-5 py-3 w-14">Rank</th>
                          <th className="px-5 py-3">Student</th>
                          <th className="px-5 py-3">Subjects</th>
                          <th className="px-5 py-3">Mean</th>
                          <th className="px-5 py-3">Grade</th>
                          <th className="px-5 py-3">Remark</th>
                          <th className="px-5 py-3 text-right">Report card</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                              {cls.students.length === 0 ? "No marks entered for this class yet" : "No student matches your search"}
                            </td>
                          </tr>
                        ) : (
                          rows.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50">
                              <td className={`px-5 py-3 font-bold ${s.rank && s.rank <= 3 ? "text-orange-600" : "text-slate-500"}`}>{s.rank ?? "—"}</td>
                              <td className="px-5 py-3">
                                <b>{s.name}</b>
                                <span className="block text-[10px] font-mono text-slate-400">{s.admissionNumber}</span>
                              </td>
                              <td className="px-5 py-3">{s.subjects}</td>
                              <td className="px-5 py-3 font-semibold">{s.mean == null ? "—" : `${s.mean}%`}</td>
                              <td className="px-5 py-3">
                                <span className={`px-2 py-0.5 rounded-full font-semibold ${gradeTone(s.passed)}`}>{s.grade || "—"}</span>
                              </td>
                              <td className="px-5 py-3">
                                {savedRemarks[s.id] ? (
                                  <span className="text-emerald-700 font-semibold"><i className="fa-solid fa-check mr-1" />Saved</span>
                                ) : (
                                  <span className="text-slate-400">Suggested</span>
                                )}
                              </td>
                              <td className="px-5 py-3 text-right whitespace-nowrap">
                                <button onClick={() => setPreview(s)} className="text-orange-600 font-semibold hover:underline">
                                  <i className="fa-solid fa-eye mr-1" />Preview
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="px-5 py-3 border-t border-slate-200 text-xs text-slate-500">
                    {rows.length === 0 ? "No entries" : `Showing ${rows.length} of ${cls.students.length} student${cls.students.length === 1 ? "" : "s"}`}
                  </div>
                </div>
              </>
            )
          )}
        </>
      )}

      {preview && cls && (
        <ReportCardPreview
          row={preview}
          fetchCard={fetchCard}
          buildHTML={buildHTML}
          remark={remarks[preview.id]}
          saved={savedRemarks[preview.id]}
          saving={saving}
          onRemark={(value) => setRemarks((r) => ({ ...r, [preview.id]: value }))}
          onSave={() => saveOne(preview)}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}

function Kpi({ label, value, hint, tone = "" }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-[11px] font-semibold text-slate-500 uppercase">{label}</p>
      <h3 className={`text-2xl font-bold mt-1 truncate ${tone}`}>{value}</h3>
      {hint && <p className="text-xs text-slate-500 mt-0.5 truncate">{hint}</p>}
    </div>
  );
}

/* ----------------------------- single-student preview ----------------------------- */

function ReportCardPreview({ row, fetchCard, buildHTML, remark, saved, saving, onRemark, onSave, onClose }) {
  const [cardData, setCardData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setCardData(null);
    setError("");
    fetchCard(row.id)
      .then((d) => alive && setCardData(d))
      .catch((err) => alive && setError(err.response?.data?.message || "Failed to load the report card"));
    return () => {
      alive = false;
    };
  }, [row.id, fetchCard]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const html = cardData ? buildHTML(row, cardData, remark) : "";
  const suggested = row.suggestedRemark || "";
  const current = remark ?? suggested;
  const isSaved = saved !== undefined && saved === current.trim();

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl w-full max-w-3xl border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto relative"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-slate-200 px-5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold text-sm truncate">{row.name}</h3>
            <p className="text-[11px] text-slate-500 font-mono">{row.admissionNumber}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => html && printHTML(html)}
              disabled={!html}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-semibold px-3 py-2 rounded-lg"
            >
              <i className="fa-solid fa-print mr-1" />Print
            </button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
              <i className="fa-solid fa-xmark text-xl" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {error ? (
            <p className="text-sm text-red-600 py-8 text-center">{error}</p>
          ) : !cardData ? (
            <p className="text-sm text-slate-400 py-10 text-center">Loading…</p>
          ) : (
            <>
              <div className="border border-slate-200 rounded-xl p-5 overflow-x-auto" dangerouslySetInnerHTML={{ __html: html }} />

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold uppercase text-slate-600">Class teacher's remarks</label>
                  {suggested && (
                    <button onClick={() => onRemark(suggested)} className="text-[11px] font-semibold text-orange-600 hover:underline">
                      Use suggested remark
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={current}
                  onChange={(e) => onRemark(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-orange-500"
                />
                <div className="flex items-center justify-between gap-3 mt-1.5">
                  <p className={`text-[11px] ${isSaved ? "text-emerald-600" : "text-slate-400"}`}>
                    {isSaved
                      ? "Saved — it prints on the card and parents see it once the exam is approved."
                      : "Not saved yet. Unsaved text still prints from this page, but isn't stored."}
                  </p>
                  <button
                    onClick={onSave}
                    disabled={saving || isSaved}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold px-3 py-1.5 rounded-lg whitespace-nowrap"
                  >
                    {saving ? "Saving…" : "Save remark"}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
