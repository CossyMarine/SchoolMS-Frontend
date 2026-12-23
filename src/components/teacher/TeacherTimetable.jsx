import { useEffect, useState } from "react";
import API from "../../api/axios";
import { DAYS, usePeriods } from "../../utils/timetable";
import ExamTimetableView from "../ExamTimetableView";
import { Chip } from "../admin/exams/examKit";

export default function TeacherTimetable({ onOpenClass }) {
  const now = new Date().getDay();
  const [periods] = usePeriods();
  const [view, setView] = useState("lessons");
  const [day, setDay] = useState(DAYS[now >= 1 && now <= 5 ? now - 1 : 0]);
  const [slots, setSlots] = useState([]);

  useEffect(() => {
    API.get("/timetable/mine").then((res) => setSlots(res.data.slots)).catch(() => {});
  }, []);

  const lessons = slots.filter((s) => s.day === day).sort((a, b) => a.period - b.period);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Chip on={view === "lessons"} onClick={() => setView("lessons")}>Lessons</Chip>
        <Chip on={view === "exams"} onClick={() => setView("exams")}>Exams</Chip>
      </div>

      {view === "exams" ? (
        <ExamTimetableView url="/exams/timetables/mine" />
      ) : (
        <>
          <div className="flex gap-2">
            {DAYS.map((d) => <Chip key={d} on={day === d} onClick={() => setDay(d)}>{d}</Chip>)}
          </div>
          {!lessons.length && <p className="text-sm text-slate-400">No lessons on {day}.</p>}
          {lessons.map((s) => (
            <button
              key={s._id}
              onClick={() => onOpenClass(s.class?._id, s.subject?._id)}
              className="w-full text-left bg-white border border-slate-200 rounded-xl p-4 flex gap-4 text-xs hover:border-orange-400"
            >
              <b className="w-12">{periods[s.period - 1]}</b>
              <span>
                <b className="block">{s.subject?.name}</b>
                {s.class?.name} {s.stream} {s.room || s.class?.room}
              </span>
            </button>
          ))}
        </>
      )}
    </div>
  );
}
