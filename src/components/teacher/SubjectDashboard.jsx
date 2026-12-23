import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import API from "../../api/axios";
import { usePeriods } from "../../utils/timetable";
import { Kpi, Panel, Chart } from "./Cards";

const mean = (list) => (list.length ? Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10 : null);

async function classStats(a, index) {
  const classId = a.class._id;
  const [roster, exams] = await Promise.all([
    API.get("/students/roster", { params: { classId, stream: a.stream || undefined } }),
    API.get("/exams", { params: { classId } }),
  ]);
  const exam = exams.data.exams[0];
  const ids = new Set(roster.data.students.map((s) => s._id));
  let results = [];
  if (exam) {
    const res = await API.get(`/exams/${exam._id}/class/${classId}`);
    results = res.data.results.filter(
      (r) => r.subject?._id === a.subject?._id && ids.has(r.student?._id) && r.scores.length === exam.components.length
    );
  }
  return {
    index,
    name: `${a.class.name} ${a.stream || ""} · ${a.subject?.name}`,
    learners: [...ids],
    scores: results.map((r) => r.totalPercentage),
    grades: results.map((r) => r.grade),
    mean: mean(results.map((r) => r.totalPercentage)),
    pending: exam ? ids.size - results.length : 0,
  };
}

export default function SubjectDashboard({ assignments, onOpenMarks }) {
  const [periods] = usePeriods();
  const [stats, setStats] = useState(null);
  const [slots, setSlots] = useState([]);
  const [notices, setNotices] = useState([]);

  useEffect(() => {
    let alive = true;
    Promise.all(assignments.map((a, i) => (a.class ? classStats(a, i) : null)))
      .then((list) => alive && setStats(list.filter(Boolean)))
      .catch(() => alive && toast.error("Couldn't load your class figures"));
    return () => { alive = false; };
  }, [assignments]);

  useEffect(() => {
    API.get("/timetable/mine").then((res) => setSlots(res.data.slots)).catch(() => {});
    API.get("/notices").then((res) => setNotices(res.data.notices.slice(0, 3))).catch(() => {});
  }, []);

  if (!stats) return <p className="text-sm text-slate-400">Loading…</p>;

  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];
  const today = slots.filter((s) => s.day === day).sort((a, b) => a.period - b.period);
  const overall = mean(stats.flatMap((s) => s.scores));
  const pending = stats.reduce((t, s) => t + s.pending, 0);
  const grades = stats.flatMap((s) => s.grades).reduce((m, g) => ({ ...m, [g]: (m[g] || 0) + 1 }), {});

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi label="Classes" value={stats.length} />
        <Kpi label="Learners" value={new Set(stats.flatMap((s) => s.learners)).size} />
        <Kpi label="Mean score" value={overall === null ? "—" : `${overall}%`} />
        <Kpi label="Marks pending" value={pending} alert={pending > 0} />
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <Chart title="Performance by class" className="md:col-span-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats}>
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis domain={[0, 100]} width={30} tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="mean" name="Mean %" fill="#f97316" />
            </BarChart>
          </ResponsiveContainer>
        </Chart>
        <Chart title="Grade distribution">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={Object.entries(grades).sort().map(([grade, count]) => ({ grade, count }))}>
              <XAxis dataKey="grade" tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} width={30} tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="count" name="Learners" fill="#f97316" />
            </BarChart>
          </ResponsiveContainer>
        </Chart>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        <Panel title="Today's lessons" empty="No lessons today.">
          {today.map((s) => (
            <p key={s._id}>
              <b>{periods[s.period - 1]}</b> {s.subject?.name} · {s.class?.name} {s.stream}
            </p>
          ))}
        </Panel>
        <Panel title="To do" empty="All marks entered.">
          {stats.filter((s) => s.pending > 0).map((s) => (
            <button key={s.index} onClick={() => onOpenMarks(s.index)} className="block text-left hover:text-orange-600">
              <b>{s.pending} marks pending</b> · {s.name} →
            </button>
          ))}
        </Panel>
        <Panel title="Latest notices" empty="No notices.">
          {notices.map((n) => <p key={n._id}><b>{n.title}</b><br />{n.body}</p>)}
        </Panel>
      </div>
    </div>
  );
}
