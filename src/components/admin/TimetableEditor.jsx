// src/components/admin/TimetableEditor.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { WeekGrid } from "../Timetable";

const input = "px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white";

export default function TimetableEditor() {
  const [lists, setLists] = useState({ classes: [], subjects: [], teachers: [] });
  const [classId, setClassId] = useState("");
  const [stream, setStream] = useState("");
  const [slots, setSlots] = useState([]);
  const [draft, setDraft] = useState(null);

  const streams = lists.classes.find((c) => c._id === classId)?.streams || [];
  const ready = classId && (!streams.length || stream);

  useEffect(() => {
    Promise.all([API.get("/classes"), API.get("/subjects"), API.get("/teachers")])
      .then(([c, s, t]) =>
        setLists({ classes: c.data.classes, subjects: s.data.subjects, teachers: t.data.teachers })
      )
      .catch(() => toast.error("Couldn't load classes"));
  }, []);

  useEffect(() => {
    let alive = true;
    setSlots([]);
    setDraft(null);
    if (ready) {
      API.get("/timetable", { params: { classId, stream } })
        .then((res) => alive && setSlots(res.data.slots))
        .catch(() => toast.error("Couldn't load the timetable"));
    }
    return () => { alive = false; };
  }, [classId, stream, ready]);

  const pick = (day, period, slot) =>
    setDraft({
      day,
      period,
      subjectId: slot?.subject?._id || "",
      teacherId: slot?.teacher?._id || "",
      room: slot?.room || "",
    });

  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    try {
      const res = await API.put("/timetable", { ...draft, classId, stream });
      setSlots(res.data.slots);
      setDraft(null);
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't save the lesson");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select value={classId} onChange={(e) => { setClassId(e.target.value); setStream(""); }} className={input}>
          <option value="">Select class</option>
          {lists.classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        {streams.length > 0 && (
          <select value={stream} onChange={(e) => setStream(e.target.value)} className={input}>
            <option value="">Select stream</option>
            {streams.map((s) => <option key={s._id} value={s.name}>{s.name}</option>)}
          </select>
        )}
      </div>

      {draft && (
        <form onSubmit={save} className="bg-white border border-orange-200 rounded-xl p-4 flex flex-wrap items-center gap-2">
          <b className="text-sm">{draft.day} · period {draft.period}</b>
          <select value={draft.subjectId} onChange={set("subjectId")} className={input}>
            <option value="">No lesson</option>
            {lists.subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          <select value={draft.teacherId} onChange={set("teacherId")} className={input}>
            <option value="">No teacher</option>
            {lists.teachers.map((t) => <option key={t._id} value={t._id}>{t.user?.fullName}</option>)}
          </select>
          <input value={draft.room} onChange={set("room")} placeholder="Room (optional)" className={input} />
          <button className="bg-orange-500 text-white text-sm font-bold px-4 py-2 rounded-lg">Save</button>
          <button type="button" onClick={() => setDraft(null)} className="text-sm text-slate-500">Cancel</button>
        </form>
      )}

      {ready ? (
        <WeekGrid
          slots={slots}
          onPick={pick}
          renderSlot={(s) => (
            <>
              <p className="font-bold">{s.subject?.name}</p>
              <p className="text-slate-500">{s.teacher?.user?.fullName}</p>
              <p className="text-slate-400">{s.room}</p>
            </>
          )}
        />
      ) : (
        <p className="text-sm text-slate-400">Pick a class to edit its week.</p>
      )}
    </div>
  );
}
