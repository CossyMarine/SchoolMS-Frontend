import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Failed to load broadsheet");
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

const cell = (r) => {
  if (!r) return "—";
  if (r.status !== "incomplete") return r.totalPercentage;
  const states = r.paperScores?.map((p) => p.state) || [];
  if (states.includes("missing")) return "Inc";
  if (states.includes("absent")) return "AB";
  return states.length && states.every((s) => s === "exempt") ? "EX" : "Inc";
};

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
      API.get(`/exams/${examId}/summary`, { timeout: 30000 }),
    ])
      .then(([s, sub, r, sum]) => {
        if (!alive) return;
        setSheet({
          students: s.data.students,
          subjects: [...sub.data.compulsory, ...sub.data.optional].map((x) => x.subject).filter(Boolean),
          results: r.data.results,
          standings: sum.data.classes.find((c) => c.id === classId)?.students || [],
        });
      })
      .catch((err) => alive && fail(err));
    return () => { alive = false; };
  }, [examId, classId, stream]);

  const subjects = sheet?.subjects || [];
  let rows = [];
  if (sheet) {
    const marks = new Map(sheet.results.map((r) => [`${r.student?._id}:${r.subject?._id}`, r]));
    const standing = new Map(sheet.standings.map((x) => [x.id, x]));
    rows = sheet.students
      .map((s) => {
        const st = standing.get(s._id);
        return {
          ...s,
          rank: (stream ? st?.streamRank : st?.rank) ?? null,
          mean: st?.mean ?? null,
          grade: st?.grade ?? null,
          scores: subjects.map((x) => cell(marks.get(`${s._id}:${x._id}`))),
        };
      })
      .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
  }

  const headers = ["Rank", "Adm no", "Student", ...subjects.map((x) => x.name), "Mean", "Grade"];
  const line = (r) => [r.rank, r.admissionNumber, `${r.firstName} ${r.lastName}`, ...r.scores, r.mean, r.grade];

  const exportCSV = () => {
    const csv = [headers, ...rows.map(line)].map((l) => l.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `Broadsheet_${classDoc?.name}${stream ? `_${stream}` : ""}_${exam?.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chips = (options, value, onPick) => (
    <div className="flex flex-wrap gap-2">
      {options.map(([key, text]) => <Chip key={key} on={value === key} onClick={() => onPick(key)}>{text}</Chip>)}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="space-y-3 print:hidden">
        <Card title="1. Exam">
          {chips(exams.map((e) => [e._id, `${e.name} · ${e.term} ${e.academicYear}`]), examId,
            (id) => { setExamId(id); setClassId(""); setStream(""); })}
        </Card>
        {exam && (
          <Card title="2. Class">
            {chips(exam.classes.map((c) => [c._id, c.name]), classId, (id) => { setClassId(id); setStream(""); })}
            {classDoc?.streams?.length > 0 &&
              chips([["", "All streams"], ...classDoc.streams.map((s) => [s.name, s.name])], stream, setStream)}
          </Card>
        )}
      </div>

      {sheet ? (
        <div className="bg-white border border-slate-200 rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4">
            <p className="text-xs text-slate-500">
              {exam?.name} · {classDoc?.name} {stream}. AB = absent, EX = exempt, Inc = incomplete. Unranked students have no position.
            </p>
            <Chip disabled={!rows.length} onClick={exportCSV}>Export CSV</Chip>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>{headers.map((h) => <th key={h} className="px-3 py-3">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!rows.length && <tr><td colSpan={headers.length} className="px-5 py-8 text-center text-slate-400">No students in this class yet.</td></tr>}
                {rows.map((r) => (
                  <tr key={r._id} className="hover:bg-orange-50">
                    {line(r).map((v, i) => <td key={i} className="px-3 py-2">{v ?? "—"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-400 text-center border border-dashed rounded-2xl p-10">{examId && classId ? "Loading…" : "Choose an exam and class."}</p>
      )}
    </div>
  );
}
