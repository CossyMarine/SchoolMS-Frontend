import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card } from "./examKit";

export default function Analytics() {
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [trends, setTrends] = useState(null);

  useEffect(() => {
    API.get("/classes").then((r) => setClasses(r.data.classes)).catch(() => toast.error("Failed to load classes"));
    API.get("/subjects").then((r) => setSubjects(r.data.subjects)).catch(() => toast.error("Failed to load subjects"));
  }, []);

  useEffect(() => {
    let alive = true;
    setTrends(null);
    API.get("/analytics/trends", { params: { classId: classId || undefined, subjectId: subjectId || undefined } })
      .then((r) => alive && setTrends(r.data.trends.filter((t) => t.resultsCount)))
      .catch(() => toast.error("Failed to load analytics"));
    return () => { alive = false; };
  }, [classId, subjectId]);

  const chips = (all, list, value, onPick) => (
    <div className="flex flex-wrap gap-2">
      <Chip on={!value} onClick={() => onPick("")}>{all}</Chip>
      {list.map((x) => <Chip key={x._id} on={value === x._id} onClick={() => onPick(x._id)}>{x.name}</Chip>)}
    </div>
  );

  return (
    <div className="space-y-3">
      <Card title="Class">{chips("Whole school", classes, classId, setClassId)}</Card>
      <Card title="Subject">{chips("All subjects", subjects, subjectId, setSubjectId)}</Card>
      {!trends && <p className="text-sm text-slate-400 text-center p-6">Loading…</p>}
      {trends && !trends.length && <p className="text-sm text-slate-400 text-center border border-dashed rounded-2xl p-6">No approved results yet.</p>}
      {trends?.map((t, i) => {
        const change = i ? Math.round((t.mean - trends[i - 1].mean) * 10) / 10 : 0;
        return (
          <div key={t.examId} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
            <div className="flex justify-between gap-2 text-sm">
              <b>{t.name} · {t.term} {t.academicYear}</b>
              <b className={change > 0 ? "text-emerald-600" : change < 0 ? "text-red-600" : ""}>
                {t.mean}%{change ? ` ${change > 0 ? "▲" : "▼"}${Math.abs(change)}` : ""}
              </b>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-orange-500" style={{ width: `${t.mean}%` }} /></div>
            <p className="text-xs text-slate-500">Pass rate {t.passRate == null ? "—" : `${t.passRate}%`} · {t.resultsCount} results</p>
            <div className="flex flex-wrap gap-1">
              {Object.entries(t.grades).sort().map(([grade, count]) => (
                <span key={grade} className="bg-slate-100 rounded-lg px-2 py-1 text-xs"><b>{grade}</b> {count}</span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
