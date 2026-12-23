import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card, TeacherPick } from "./examKit";

const input = "border border-slate-200 rounded-lg px-3 py-2 text-xs w-full";
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const EMPTY = { stream: "", date: "", start: "", duration: 120, venue: "", invigilator: "" };
let count = 0;
const uid = () => `row-${count++}`;

// saved sittings first, then every paper that has no time yet
function buildRows(exam, schedule) {
  const saved = schedule.map((s) => ({
    key: uid(),
    subject: String(s.subject),
    paperId: s.paperId || "",
    title: `${s.subjectName} ${s.paperName || ""}`.trim(),
    classes: s.classes.map((c) => c._id),
    stream: s.stream || "",
    date: s.date,
    start: s.start,
    duration: s.duration,
    venue: s.venue || "",
    invigilator: s.invigilator?._id || "",
  }));
  const covered = new Set(saved.flatMap((r) => r.classes.map((c) => `${c}|${r.subject}|${r.paperId}`)));
  const open = {};
  (exam.subjects || []).forEach((s) => {
    const setup = exam.paperSetups?.find((x) => x.class === s.class && x.subject === s.subject);
    (setup?.papers || [{ _id: "", name: "" }]).forEach((p) => {
      if (covered.has(`${s.class}|${s.subject}|${p._id}`)) return;
      const id = `${s.subject}|${p._id}`;
      open[id] ||= { ...EMPTY, key: uid(), subject: s.subject, paperId: p._id, title: `${s.subjectName} ${p.name}`.trim(), classes: [] };
      open[id].classes.push(s.class);
    });
  });
  return [...saved, ...Object.values(open)];
}

export default function ExamTimetableEditor({ exam, schedule, onClose, onSaved }) {
  const [rows, setRows] = useState(() => buildRows(exam, schedule));
  const [teachers, setTeachers] = useState([]);
  const [busy, setBusy] = useState(false);
  const nameOf = (id) => exam.classes.find((c) => c._id === id)?.name;

  useEffect(() => {
    API.get("/teachers").then((r) => setTeachers(r.data.teachers)).catch(fail);
  }, []);

  const patch = (key, change) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const split = (row) =>
    setRows((list) => list.flatMap((r) => (r.key === row.key ? row.classes.map((c) => ({ ...row, key: uid(), classes: [c] })) : [r])));

  const save = async () => {
    setBusy(true);
    try {
      await API.put(`/exams/${exam._id}/schedule`, {
        schedule: rows
          .filter((r) => r.date || r.start)
          .map(({ key, title, ...r }) => ({ ...r, invigilator: r.invigilator || undefined })),
      });
      toast.success("Timetable saved");
      onSaved();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  if (!rows.length) {
    return (
      <Card title="Nothing to schedule" hint="This exam has no subject list.">
        <Chip onClick={onClose}>Close</Chip>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <Card key={r.key} title={r.title} hint={`${r.classes.map(nameOf).join(", ")}${r.stream ? ` · ${r.stream}` : ""}`}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <input type="date" className={input} value={r.date} onChange={(e) => patch(r.key, { date: e.target.value })} />
            <input type="time" className={input} value={r.start} onChange={(e) => patch(r.key, { start: e.target.value })} />
            <input className={input} placeholder="Venue" value={r.venue} onChange={(e) => patch(r.key, { venue: e.target.value })} />
            <TeacherPick teachers={teachers} value={r.invigilator} onChange={(v) => patch(r.key, { invigilator: v })} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[60, 90, 120, 150, 180].map((d) => (
              <Chip key={d} on={r.duration === d} onClick={() => patch(r.key, { duration: d })}>{d} min</Chip>
            ))}
            {r.classes.length > 1 && (
              <button type="button" onClick={() => split(r)} className="text-xs font-semibold text-orange-600">Different time per class</button>
            )}
            {(r.date || r.start) && (
              <button type="button" onClick={() => patch(r.key, { date: "", start: "" })} className="text-xs font-semibold text-red-600">Remove time</button>
            )}
          </div>
        </Card>
      ))}
      <div className="flex justify-end gap-2">
        <Chip onClick={onClose}>Cancel</Chip>
        <Chip on disabled={busy} onClick={save}>{busy ? "Saving…" : "Save timetable"}</Chip>
      </div>
    </div>
  );
}
