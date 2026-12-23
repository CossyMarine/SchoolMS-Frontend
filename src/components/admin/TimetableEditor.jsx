import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { WeekGrid } from "../Timetable";
import { usePeriods } from "../../utils/timetable";
import LessonTimes from "./LessonTimes";
import { Chip, Card } from "./exams/examKit";

const input = "w-full px-3 py-2 border border-slate-200 rounded-lg text-xs";
const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const NONE = { subjects: [], teachers: [], busy: [] };

export default function TimetableEditor() {
  const [periods, setPeriods] = usePeriods();
  const [classes, setClasses] = useState([]);
  const [classId, setClassId] = useState("");
  const [stream, setStream] = useState("");
  const [slots, setSlots] = useState([]);
  const [options, setOptions] = useState(NONE);
  const [draft, setDraft] = useState(null);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const streams = classes.find((c) => c._id === classId)?.streams || [];
  const ready = classId && (!streams.length || stream);

  useEffect(() => {
    API.get("/classes").then((r) => setClasses(r.data.classes)).catch(fail);
  }, []);

  useEffect(() => {
    let alive = true;
    setSlots([]);
    setOptions(NONE);
    setDraft(null);
    if (ready) {
      const params = { classId, stream };
      Promise.all([API.get("/timetable", { params }), API.get("/timetable/options", { params })])
        .then(([t, o]) => {
          if (!alive) return;
          setSlots(t.data.slots);
          setOptions(o.data);
        })
        .catch(fail);
    }
    return () => { alive = false; };
  }, [classId, stream, ready]);

  const pick = (day, period, slot) => {
    setSearch("");
    setDraft({
      day,
      period,
      exists: !!slot,
      subjectId: slot?.subject?._id || "",
      teacherId: slot?.teacher?._id || "",
      room: slot?.room || "",
    });
  };
  const set = (change) => setDraft((d) => ({ ...d, ...change }));

  const save = async (body) => {
    setSaving(true);
    try {
      const res = await API.put("/timetable", { ...body, classId, stream });
      setSlots(res.data.slots);
      setDraft(null);
    } catch (err) {
      fail(err);
    } finally {
      setSaving(false);
    }
  };

  const busyAt = (teacherId) =>
    options.busy.find((b) => b.teacher === teacherId && b.day === draft.day && b.period === draft.period);

  const teachers = !draft ? [] : options.teachers.filter((t) =>
    t._id === draft.teacherId ||
    (search ? t.name.toLowerCase().includes(search.toLowerCase()) : t.subjects.includes(draft.subjectId))
  );

  return (
    <div className="space-y-4">
      <LessonTimes periods={periods} onSaved={setPeriods} />

      <Card title="Class timetable" hint="Pick a class, then tap a period to edit it.">
        <div className="flex flex-wrap gap-2">
          {classes.map((c) => (
            <Chip key={c._id} on={c._id === classId} onClick={() => { setClassId(c._id); setStream(""); }}>{c.name}</Chip>
          ))}
        </div>
        {streams.length > 0 && (
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {streams.map((s) => <Chip key={s._id} on={s.name === stream} onClick={() => setStream(s.name)}>{s.name}</Chip>)}
          </div>
        )}
      </Card>

      {ready && (
        <WeekGrid
          periods={periods}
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
      )}

      {draft && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center sm:p-4" onClick={() => setDraft(null)}>
          <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 max-h-[85vh] overflow-y-auto space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold">{draft.day} · {periods[draft.period - 1]}</h3>

            <p className="text-xs font-semibold text-slate-600">Subject</p>
            <div className="flex flex-wrap gap-2">
              {options.subjects.map((s) => (
                <Chip key={s._id} on={s._id === draft.subjectId} onClick={() => set({ subjectId: s._id, teacherId: "" })}>{s.name}</Chip>
              ))}
              {!options.subjects.length && <p className="text-xs text-slate-400">Add subjects to this class under Subjects first.</p>}
            </div>

            {draft.subjectId && (
              <>
                <p className="text-xs font-semibold text-slate-600">Teacher</p>
                <input className={input} placeholder="Search any teacher…" value={search} onChange={(e) => setSearch(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  {teachers.map((t) => {
                    const busy = busyAt(t._id);
                    return (
                      <Chip key={t._id} on={t._id === draft.teacherId} disabled={!!busy}
                        onClick={() => set({ teacherId: draft.teacherId === t._id ? "" : t._id })}>
                        {t.name}{busy && ` · in ${busy.where}`}
                      </Chip>
                    );
                  })}
                  {!teachers.length && <p className="text-xs text-slate-400">No matching teacher. Try searching.</p>}
                </div>
                <input className={input} placeholder="Room (optional)" value={draft.room} onChange={(e) => set({ room: e.target.value })} />
              </>
            )}

            <div className="flex justify-between gap-2 pt-2">
              {draft.exists ? (
                <Chip disabled={saving} onClick={() => save({ day: draft.day, period: draft.period, subjectId: "" })}>Remove lesson</Chip>
              ) : <span />}
              <div className="flex gap-2">
                <Chip onClick={() => setDraft(null)}>Cancel</Chip>
                <Chip on disabled={saving || !draft.subjectId} onClick={() => save(draft)}>{saving ? "Saving…" : "Save"}</Chip>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
