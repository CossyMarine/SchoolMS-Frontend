import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../api/axios";
import { Card, niceDate } from "./admin/exams/examKit";

export default function ExamTimetableView({ url }) {
  const [exams, setExams] = useState(null);

  useEffect(() => {
    let alive = true;
    setExams(null);
    API.get(url)
      .then((r) => alive && setExams(r.data.exams))
      .catch(() => { if (alive) { setExams([]); toast.error("Couldn't load the exam timetable"); } });
    return () => { alive = false; };
  }, [url]);

  if (!exams) return <p className="text-sm text-slate-400">Loading…</p>;
  if (!exams.length) return <p className="text-sm text-slate-400">No exam timetable has been published.</p>;

  return (
    <div className="space-y-4">
      {exams.map((e) => (
        <Card key={e._id} title={e.name} hint={`${e.term} · ${e.academicYear}`}>
          {e.schedule.map((s) => (
            <div key={s._id} className="flex gap-4 text-xs border-t border-slate-100 pt-3">
              <div className="w-20 shrink-0">
                <p className="font-bold">{niceDate(s.date)}</p>
                <p className="text-slate-500">{s.start}</p>
              </div>
              <div>
                <p className="font-bold">{s.subjectName} {s.paperName}</p>
                <p className="text-slate-500">
                  {[s.classes.map((c) => c.name).join(", "), s.stream, `${s.duration} min`, s.venue].filter(Boolean).join(" · ")}
                </p>
                {s.invigilating && <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-semibold">You invigilate</span>}
              </div>
            </div>
          ))}
        </Card>
      ))}
    </div>
  );
}
