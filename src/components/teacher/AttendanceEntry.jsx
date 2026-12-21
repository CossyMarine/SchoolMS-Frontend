// src/components/teacher/AttendanceEntry.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const today = () => new Date().toLocaleDateString("en-CA"); // local YYYY-MM-DD

export default function AttendanceEntry({ classTeacherOf }) {
  const [date, setDate] = useState(today);
  const [students, setStudents] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [saving, setSaving] = useState(false);

  // my-assignments returns the class as a plain id
  const classId = classTeacherOf?.class?._id || classTeacherOf?.class;
  const stream = classTeacherOf?.stream || undefined;

  useEffect(() => {
    setStudents([]);
    if (!classId || !date) return;
    let alive = true;
    Promise.all([
      API.get("/students/roster", { params: { classId, stream } }),
      API.get("/attendance", { params: { classId, stream, date } }),
    ])
      .then(([s, a]) => {
        if (!alive) return;
        const saved = Object.fromEntries((a.data.attendance?.records || []).map((r) => [r.student, r.status]));
        setStudents(s.data.students);
        setStatuses(Object.fromEntries(s.data.students.map((x) => [x._id, saved[x._id] || "present"])));
      })
      .catch((err) => alive && toast.error(err.response?.data?.message || "Failed to load attendance"));
    return () => { alive = false; };
  }, [classId, stream, date]);

  if (!classId) {
    return <p className="text-sm text-gray-400">You are not assigned as a class teacher for any class.</p>;
  }

  const save = async () => {
    setSaving(true);
    try {
      await API.post("/attendance", {
        classId,
        stream,
        date,
        records: students.map((s) => ({ studentId: s._id, status: statuses[s._id] })),
      });
      toast.success("Attendance recorded");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save attendance");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label className="text-xs font-bold text-gray-500 uppercase">Date</label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
        />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100">
        {students.map((s) => (
          <div key={s._id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
            <span className="text-sm font-medium text-gray-900">{s.firstName} {s.lastName}</span>
            <div className="flex gap-1">
              {["present", "absent", "late", "excused"].map((status) => (
                <button
                  key={status}
                  onClick={() => setStatuses((p) => ({ ...p, [s._id]: status }))}
                  className={`text-xs px-2.5 py-1 rounded capitalize transition ${
                    statuses[s._id] === status ? "bg-brand-orange text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={save}
        disabled={saving || students.length === 0}
        className="bg-brand-orange hover:bg-brand-orange-hover disabled:opacity-60 text-white text-sm font-semibold px-5 py-2 rounded-lg"
      >
        {saving ? "Saving…" : "Save Attendance"}
      </button>
    </div>
  );
}
