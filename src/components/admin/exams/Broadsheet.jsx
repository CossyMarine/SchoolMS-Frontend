import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import ExportPreview from "../../ExportPreview";
import { Chip, Card } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Failed to load broadsheet");

const cell = (r) => {
  if (!r) return "—";
  if (r.status === "incomplete") return r.excuse === "absent" ? "AB" : r.excuse === "exempt" ? "EX" : "Inc";
  return [r.percentage, r.grade].filter((v) => v != null).join(" ");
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
      .then(([e, c]) => { setExams(e.data.exams || []); setClasses(c.data.classes || []); })
      .catch(fail);
  }, []);

  useEffect(() => {
    setSheet(null);
    if (!examId || !classId) return;
    let alive = true;
    const params = { stream: stream || undefined };
    Promise.all([
      API.get("/students/roster", { params: { classId, ...params } }),
      API.get(`/exams/${examId}/class/${classId}/broadsheet`, { params, timeout: 30000 }),
    ])
      .then(([s, b]) => alive && setSheet({ students: s.data.students, ...b.data }))
      .catch((err) => alive && fail(err));
    return () => { alive = false; };
  }, [examId, classId, stream]);

  let headers = [];
  let lines = [];
  if (sheet) {
    const standing = new Map(sheet.rows.map((r) => [r.id, r]));
    const rankKey = stream ? "streamRank" : "rank";
    const rows = sheet.students
      .map((s) => ({ s, st: standing.get(s._id) }))
      .sort((a, b) => (a.st?.[rankKey] ?? Infinity) - (b.st?.[rankKey] ?? Infinity));
    // only show columns that this class's rules actually produce
    const extra = [
      ["Total", "total"], ["Mean", "mean"], ["Points", "points"], ["Avg points", "meanPoints"], ["Grade", "grade"],
      ["Stream pos", "streamRank"], ["Gender pos", "genderRank"], ["Level pos", "levelRank"], ["School pos", "schoolRank"],
    ].filter(([, key]) => !(stream && key === "streamRank") && sheet.rows.some((r) => r[key] != null));

    headers = ["Rank", "Adm No", "Student Name", ...sheet.subjects.map((x) => x.name), ...extra.map(([h]) => h)];
    lines = rows.map(({ s, st }) => ({
      id: s._id,
      values: [
        st?.[rankKey], s.admissionNumber, `${s.firstName} ${s.lastName}`,
        ...sheet.subjects.map((x) => cell(st?.subjectResults.find((r) => r.subject === x.id))),
        ...extra.map(([, key]) => st?.[key]),
      ].map((v) => v ?? "—"),
    }));
    if (lines.length) {
      lines.push({
        id: "means",
        values: ["", "", "Subject mean", ...sheet.subjects.map((x) => x.mean ?? "—"), ...extra.map(() => "")],
      });
    }
  }
  const title = `Broadsheet, ${classDoc?.name || ""} ${stream} ${exam?.name || ""} ${exam?.term || ""}`.replace(/\s+/g, " ");

  return (
    <div className="space-y-3">
      <div className="space-y-3 print:hidden">
        <Card title="1. Exam">
          <div className="flex flex-wrap gap-2">
            {exams.map((e) => <Chip key={e._id} on={examId === e._id} onClick={() => { setExamId(e._id); setClassId(""); setStream(""); }}>{e.name} · {e.term} {e.academicYear}</Chip>)}
          </div>
        </Card>
        {exam && (
          <Card title="2. Class">
            <div className="flex flex-wrap gap-2">
              {exam.classes.map((c) => <Chip key={c._id} on={classId === c._id} onClick={() => { setClassId(c._id); setStream(""); }}>{c.name}</Chip>)}
            </div>
            {classDoc?.streams?.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Chip on={!stream} onClick={() => setStream("")}>All streams</Chip>
                {classDoc.streams.map((s) => <Chip key={s.name} on={stream === s.name} onClick={() => setStream(s.name)}>{s.name}</Chip>)}
              </div>
            )}
          </Card>
        )}
      </div>

      {sheet ? (
        <div className="bg-white border border-slate-200 rounded-2xl">
          <div className="flex flex-wrap justify-between gap-2 p-4">
            <p className="text-xs text-slate-500">AB = absent, EX = exempt, Inc = incomplete.</p>
            <ExportPreview title={title} columns={headers} rows={lines.map((l) => l.values)} year={exam?.academicYear} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="bg-slate-50 uppercase"><tr>{headers.map((h) => <th key={h} className="px-3 py-3">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((l) => <tr key={l.id}>{l.values.map((v, j) => <td key={j} className="px-3 py-2">{v}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-400 text-center p-10">{examId && classId ? "Loading…" : "Choose an exam and class."}</p>
      )}
    </div>
  );
}
