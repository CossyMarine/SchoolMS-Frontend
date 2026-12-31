import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import API from "../../api/axios";
import ExportPreview from "../ExportPreview";
import { ErrorBox, Skeleton, card, errorText, get, input, nice, primary, todayKey, weekday } from "./shared";

const COLORS = { present: "bg-emerald-600", absent: "bg-red-600", late: "bg-amber-500", excused: "bg-slate-500" };
const STATUSES = Object.keys(COLORS);

export default function Register({ classId, stream = "", date, setDate, teacher = false, rosterUrl = "/students/roster", title = "Class" }) {
  const client = useQueryClient();
  const id = `${classId}|${stream}|${date}`;
  const [edits, setEdits] = useState({ id: "", values: {} });

  const status = useQuery({ queryKey: ["att-status", classId, stream], queryFn: () => get("/attendance/status", { classId, stream }) });
  const roster = useQuery({ queryKey: ["roster", rosterUrl, classId, stream], queryFn: () => get(rosterUrl, { classId, stream: stream || undefined }) });
  const day = useQuery({ queryKey: ["att-day", classId, stream, date], queryFn: () => get("/attendance", { classId, stream, date }) });

  const students = roster.data?.students || [];
  const records = day.data?.attendance?.records || [];
  const saved = Object.fromEntries(records.map((r) => [r.student, r.status]));
  const values = edits.id === id ? edits.values : {};
  const statusOf = (s) => values[s] || saved[s] || "present";
  const mark = (changes) => setEdits({ id, values: { ...values, ...changes } });

  const save = useMutation({
    mutationFn: () => {
      // keep saved entries for students who have since left the class
      const listed = new Set(students.map((s) => s._id));
      return API.post("/attendance", {
        classId, stream, date,
        records: [
          ...students.map((s) => ({ studentId: s._id, status: statusOf(s._id) })),
          ...records.filter((r) => !listed.has(r.student)).map((r) => ({ studentId: r.student, status: r.status })),
        ],
      });
    },
    onSuccess: () => {
      toast.success("Register saved");
      ["att-day", "att-status", "att-overview", "att-class"].forEach((k) => client.invalidateQueries({ queryKey: [k] }));
    },
    onError: (err) => toast.error(errorText(err)),
  });

  const failed = [status, roster, day].find((q) => q.isError);
  if (failed) return <ErrorBox error={failed.error} retry={failed.refetch} />;
  if (status.isLoading || roster.isLoading || day.isLoading) return <Skeleton rows={6} />;

  const { nextDate, missing, closedReason, term } = status.data;
  const isToday = date === todayKey();
  const noRegister = [0, 6].includes(weekday(date)) ? "Weekend" : isToday ? closedReason || (!term && "Outside term") : null;
  const outOfOrder = teacher && !isToday && nextDate && date > nextDate;

  return (
    <div className="space-y-3">
      {missing.length > 0 && date !== nextDate && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {missing.length} earlier register(s) not filled.
          <button onClick={() => setDate(nextDate)} className="ml-2 font-semibold underline">Fill {nice(nextDate)}</button>
        </div>
      )}
      {!isToday && (
        <button onClick={() => setDate(todayKey())} className="text-sm font-semibold text-orange-600">Back to today</button>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input type="date" aria-label="Register date" value={date} max={todayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} className={input} />
        <button onClick={() => mark(Object.fromEntries(students.map((s) => [s._id, "present"])))} className={input}>Mark all present</button>
        <ExportPreview
          title={`${title} ${stream} attendance, ${date}`.replace(/\s+/g, " ")}
          columns={["Adm No", "Student Name", "Status"]}
          rows={students.map((s) => [s.admissionNumber, `${s.firstName} ${s.lastName}`, statusOf(s._id)])}
          disabled={!day.data.attendance}
        />
        <span className="text-xs font-semibold text-slate-500">{day.data.attendance ? "Saved" : "Not saved yet"}</span>
      </div>

      {noRegister ? (
        <div className={`${card} p-6 text-center text-sm text-slate-600`}>No register needed: {noRegister}.</div>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            {STATUSES.map((s) => `${students.filter((x) => statusOf(x._id) === s).length} ${s}`).join(", ")}
          </p>
          <div className={`${card} divide-y divide-slate-100`}>
            {students.length === 0 && <p className="p-4 text-sm text-slate-500">No active students in this class.</p>}
            {students.map((s) => (
              <div key={s._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span className="text-sm font-medium">{s.firstName} {s.lastName}</span>
                <div className="flex gap-1">
                  {STATUSES.map((x) => (
                    <button key={x} aria-pressed={statusOf(s._id) === x} onClick={() => mark({ [s._id]: x })}
                      className={`text-xs px-2.5 py-1.5 rounded capitalize ${statusOf(s._id) === x ? `${COLORS[x]} text-white` : "bg-slate-100 text-slate-600"}`}>
                      {x}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {outOfOrder && <p className="text-sm text-red-600">Fill {nice(nextDate)} before this date.</p>}
          <button onClick={() => save.mutate()} disabled={save.isPending || !students.length || outOfOrder} className={primary}>
            {save.isPending ? "Saving…" : "Save register"}
          </button>
        </>
      )}
    </div>
  );
}
