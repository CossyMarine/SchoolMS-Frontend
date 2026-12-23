import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../api/axios";
import { DAYS, usePeriods } from "../utils/timetable";
import ExamTimetableView from "./ExamTimetableView";
import { Chip } from "./admin/exams/examKit";

export function WeekGrid({ periods, slots, renderSlot, onPick }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
      <table className="w-full min-w-[640px] text-xs">
        <thead className="bg-slate-50 text-slate-500 uppercase">
          <tr>
            <th className="p-3 text-left">Time</th>
            {DAYS.map((d) => <th key={d} className="p-3 text-left">{d}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {periods.map((time, i) => (
            <tr key={i}>
              <td className="p-3 font-mono text-slate-500">{time}</td>
              {DAYS.map((day) => {
                const slot = slots.find((s) => s.day === day && s.period === i + 1);
                return (
                  <td
                    key={day}
                    onClick={onPick ? () => onPick(day, i + 1, slot) : undefined}
                    className={`p-3 align-top ${onPick ? "cursor-pointer hover:bg-orange-50" : ""}`}
                  >
                    {slot ? renderSlot(slot) : <span className="text-slate-300">{onPick ? "+" : "—"}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Timetable({ url, forTeacher }) {
  const [periods] = usePeriods();
  const [slots, setSlots] = useState([]);
  const [view, setView] = useState("lessons");

  useEffect(() => {
    let alive = true;
    setSlots([]);
    API.get(url)
      .then((res) => alive && setSlots(res.data.slots))
      .catch(() => toast.error("Couldn't load the timetable"));
    return () => { alive = false; };
  }, [url]);

  const examUrl = forTeacher ? "/exams/timetables/mine" : `/exams/timetables/student/${url.split("/").pop()}`;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{forTeacher ? "My Timetable" : "Timetable"}</h2>
      <div className="flex gap-2">
        <Chip on={view === "lessons"} onClick={() => setView("lessons")}>Lessons</Chip>
        <Chip on={view === "exams"} onClick={() => setView("exams")}>Exams</Chip>
      </div>
      {view === "exams" ? (
        <ExamTimetableView url={examUrl} />
      ) : (
        <WeekGrid
          periods={periods}
          slots={slots}
          renderSlot={(s) => (
            <>
              <p className="font-bold">{s.subject?.name}</p>
              <p className="text-slate-500">{forTeacher ? `${s.class?.name} ${s.stream}` : s.teacher?.user?.fullName}</p>
              <p className="text-slate-400">{s.room || s.class?.room}</p>
            </>
          )}
        />
      )}
    </div>
  );
}
