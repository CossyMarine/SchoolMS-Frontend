// src/components/admin/exams/Broadsheet.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const card = "bg-white rounded-xl border border-slate-200";
const field = "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";
const fail = (err) => toast.error(err.response?.data?.message || "Failed to load broadsheet");
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export default function Broadsheet() {
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [examId, setExamId] = useState("");
  const [classId, setClassId] = useState("");
  const [stream, setStream] = useState("");
  const [sheet, setSheet] = useState(null);

  const exam = exams.find((e) => e._id === examId);
  const classDoc = classes.find((c) => c._id === classId);

  useEffect(() => {
    Promise.all([API.get("/exams"), API.get("/classes")])
      .then(([e, c]) => {
        setExams(e.data.exams || []);
        setClasses(c.data.classes || []);
      })
      .catch(fail);
  }, []);

  useEffect(() => {
    setSheet(null);
    if (!examId || !classId) return;
    let alive = true;
    Promise.all([
      API.get("/students/roster", { params: { classId, stream: stream || undefined } }),
      API.get("/class-subjects", { params: { classId } }),
      API.get(`/exams/${examId}/class/${classId}`),
    ])
      .then(([s, sub, r]) => {
        if (!alive) return;
        setSheet({
          students: s.data.students,
          compulsory: sub.data.compulsory.map((x) => x.subject).filter(Boolean),
          optional: sub.data.optional.map((x) => x.subject).filter(Boolean),
          results: r.data.results,
        });
      })
      .catch((err) => alive && fail(err));
    return () => { alive = false; };
  }, [examId, classId, stream]);

  const subjects = sheet ? [...sheet.compulsory, ...sheet.optional] : [];
  const needed = exam?.components.length || 0;

  let rows = [];
  if (sheet) {
    // a subject counts only when every paper has a mark
    const marks = new Map(
      sheet.results
        .filter((r) => r.student && r.subject && r.scores.length >= needed)
        .map((r) => [`${r.student._id}:${r.subject._id}`, r.totalPercentage])
    );
    rows = sheet.students.map((s) => {
      const scores = subjects.map((x) => marks.get(`${s._id}:${x._id}`));
      const got = scores.filter((v) => v !== undefined);
      const complete = got.length > 0 && sheet.compulsory.every((x) => marks.has(`${s._id}:${x._id}`));
      const mean = complete ? Math.round((got.reduce((a, b) => a + b, 0) / got.length) * 10) / 10 : null;
      return { ...s, scores, mean };
    });
    const means = rows.filter((r) => r.mean !== null).map((r) => r.mean);
    rows = rows
      .map((r) => ({ ...r, rank: r.mean === null ? null : means.filter((m) => m > r.mean).length + 1 }))
      .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
  }

  const exportCSV = () => {
    const lines = [
      ["Rank", "Admission No", "Name", ...subjects.map((x) => x.name), "Mean"],
      ...rows.map((r) => [r.rank, r.admissionNumber, `${r.firstName} ${r.lastName}`, ...r.scores, r.mean]),
    ];
    const csv = lines.map((l) => l.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `Broadsheet_${classDoc?.name}${stream ? `_${stream}` : ""}_${exam?.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className={`${card} p-3 flex flex-wrap gap-2 items-center print:hidden`}>
        <select value={examId} onChange={(e) => { setExamId(e.target.value); setClassId(""); setStream(""); }} className={field}>
          <option value="">Select exam</option>
          {exams.map((e) => <option key={e._id} value={e._id}>{e.name} · {e.term} {e.academicYear}</option>)}
        </select>
        <select value={classId} onChange={(e) => { setClassId(e.target.value); setStream(""); }} className={field} disabled={!exam}>
          <option value="">Select class</option>
          {exam?.classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        {classDoc?.streams?.length > 0 && (
          <select value={stream} onChange={(e) => setStream(e.target.value)} className={field}>
            <option value="">All streams</option>
            {classDoc.streams.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
          </select>
        )}
        <span className="flex-1" />
        <button onClick={exportCSV} disabled={!rows.length} className="border border-slate-300 hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold px-3 py-2 rounded-lg">
          <i className="fa-solid fa-file-csv text-orange-500 mr-1" />Export CSV
        </button>
      </div>

      {!sheet ? (
        <p className={`${card} p-10 text-center text-sm text-slate-400`}>{examId && classId ? "Loading…" : "Choose an exam and class."}</p>
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <p className="px-5 py-3 text-xs text-slate-500">
            {exam?.name} · {classDoc?.name} {stream}. Mean and rank appear once all compulsory subjects are complete.
          </p>
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-3 py-3">Rank</th>
                <th className="px-3 py-3">Adm no.</th>
                <th className="px-3 py-3">Student</th>
                {subjects.map((x) => <th key={x._id} className="px-3 py-3">{x.name}</th>)}
                <th className="px-3 py-3">Mean</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 && (
                <tr><td colSpan={subjects.length + 4} className="px-5 py-8 text-center text-slate-400">No students in this class yet.</td></tr>
              )}
              {rows.map((r) => (
                <tr key={r._id}>
                  <td className="px-3 py-2 font-semibold">{r.rank ?? "—"}</td>
                  <td className="px-3 py-2 font-mono">{r.admissionNumber}</td>
                  <td className="px-3 py-2">{r.firstName} {r.lastName}</td>
                  {r.scores.map((v, i) => <td key={subjects[i]._id} className="px-3 py-2">{v ?? "—"}</td>)}
                  <td className="px-3 py-2 font-semibold">{r.mean ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
