import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Chip, Card } from "./exams/examKit";

export default function LessonTimes({ periods, onSaved }) {
  const [draft, setDraft] = useState(null);

  const save = async () => {
    try {
      const res = await API.put("/timetable/periods", { periods: draft });
      onSaved(res.data.periods);
      setDraft(null);
      toast.success("Lesson times saved");
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't save the lesson times");
    }
  };

  return (
    <Card title="Lesson times" hint="The same times apply to every class.">
      {!draft ? (
        <Chip disabled={!periods.length} onClick={() => setDraft(periods)}>Edit times</Chip>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {draft.map((t, i) => (
              <label key={i} className="text-[10px] text-slate-500">
                Period {i + 1}
                <input type="time" value={t} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  onChange={(e) => setDraft(draft.map((x, j) => (j === i ? e.target.value : x)))} />
              </label>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Chip disabled={draft.length >= 12} onClick={() => setDraft([...draft, ""])}>+ Add period</Chip>
            <Chip disabled={draft.length <= 1} onClick={() => setDraft(draft.slice(0, -1))}>Remove last</Chip>
            <span className="flex-1" />
            <Chip onClick={() => setDraft(null)}>Cancel</Chip>
            <Chip on onClick={save}>Save</Chip>
          </div>
        </>
      )}
    </Card>
  );
}
