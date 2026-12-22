import { useEffect, useState } from "react";
import API from "../../api/axios";
import { DAYS, PERIODS } from "../../utils/timetable";

export default function TeacherTimetable({ onOpenClass }) {
  const now = new Date().getDay();
  const [day, setDay] = useState(DAYS[now >= 1 && now <= 5 ? now - 1 : 0]);
  const [slots, setSlots] = useState([]);

  useEffect(() => {
    API.get("/timetable/mine").then((res) => setSlots(res.data.slots)).catch(() => {});
  }, []);

  const lessons = slots.filter((s) => s.day === day).sort((a, b) => a.period - b.period);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {DAYS.map((d) => (
          <button
            key={d}
            onClick={() => setDay(d)}
            className={`text-xs font-semibold px-3 py-2 rounded-lg border ${day === d ? "bg-orange-500 text-white border-orange-500" : "bg-white border-slate-300"}`}
          >
            {d}
          </button>
        ))}
      </div>
      {!lessons.length && <p className="text-sm text-slate-400">No lessons on {day}.</p>}
      {lessons.map((s) => (
        <button
          key={s._id}
          onClick={() => onOpenClass(s.class?._id, s.subject?._id)}
          className="w-full text-left bg-white border border-slate-200 rounded-xl p-4 flex gap-4 text-xs hover:border-orange-400"
        >
          <b className="w-12">{PERIODS[s.period - 1]}</b>
          <span>
            <b className="block">{s.subject?.name}</b>
            {s.class?.name} {s.stream} {s.room || s.class?.room}
          </span>
        </button>
      ))}
    </div>
  );
}
