import { useState } from "react";
import Register from "../attendance/Register";
import { ClassPicker, todayKey, useClasses } from "../attendance/shared";

export default function ModeratorAttendanceEntry() {
  const [sel, setSel] = useState({ classId: "", stream: "" });
  const [date, setDate] = useState(todayKey);
  const { data = [] } = useClasses();

  return (
    <div className="space-y-4">
      <ClassPicker classes={data} value={sel} onChange={setSel} />
      {sel.classId ? (
        <Register {...sel} date={date} setDate={setDate} rosterUrl="/students"
          title={data.find((c) => c._id === sel.classId)?.name} />
      ) : (
        <p className="text-sm text-slate-500">Choose a class to record attendance.</p>
      )}
    </div>
  );
}
