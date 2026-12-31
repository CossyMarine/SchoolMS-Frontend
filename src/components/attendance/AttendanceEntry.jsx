import { useState } from "react";
import Register from "../attendance/Register";
import { ErrorBox, Skeleton, input, todayKey, useClasses } from "../attendance/shared";

export default function AttendanceEntry({ classTeacherOf }) {
  const [date, setDate] = useState(todayKey);
  const [picked, setPicked] = useState("");
  const classes = useClasses();
  const classId = classTeacherOf?.class?._id || classTeacherOf?.class;

  if (!classId) return <p className="text-sm text-slate-500">You are not a class teacher for any class.</p>;
  if (classes.isLoading) return <Skeleton />;
  if (classes.isError) return <ErrorBox error={classes.error} retry={classes.refetch} />;

  const cls = classes.data.find((c) => c._id === classId);
  const streams = cls?.streams || [];
  const stream = classTeacherOf.stream || picked || streams[0]?.name || "";

  return (
    <div className="space-y-3">
      {!classTeacherOf.stream && streams.length > 0 && (
        <select aria-label="Stream" value={stream} onChange={(e) => setPicked(e.target.value)} className={input}>
          {streams.map((s) => <option key={s.name}>{s.name}</option>)}
        </select>
      )}
      <Register teacher classId={classId} stream={stream} date={date} setDate={setDate} title={cls?.name} />
    </div>
  );
}
