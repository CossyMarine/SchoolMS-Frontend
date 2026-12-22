import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import API from "../../api/axios";
import { Kpi, Panel, Chart } from "./Cards";

const avg = (list) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null);
const pct = (v) => (v === null ? "—" : `${v}%`);

export default function ClassDashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    API.get("/teachers/my-class")
      .then((res) => setData(res.data))
      .catch((err) => toast.error(err.response?.data?.message || "Couldn't load your class"));
  }, []);

  if (!data) return <p className="text-sm text-slate-400">Loading…</p>;

  const { students, subjects, exam } = data;
  const values = (key) => students.map((s) => s[key]).filter((v) => v !== null);
  const arrears = students.reduce((t, s) => t + s.balance, 0);
  const bySubject = subjects.map((x) => ({
    name: x.name,
    mean: avg(students.map((s) => s.scores[x.id]).filter((v) => v !== undefined)),
  }));
  const top = (list, order) => [...list].sort(order).slice(0, 5);

  const lists = [
    ["Low attendance", top(students.filter((s) => s.attendance !== null && s.attendance < 85), (a, b) => a.attendance - b.attendance), (s) => `${s.attendance}%`],
    ["Highest fee arrears", top(students.filter((s) => s.balance > 0), (a, b) => b.balance - a.balance), (s) => `KES ${s.balance.toLocaleString()}`],
    ["Needs academic support", top(students.filter((s) => s.mean !== null && s.mean < 50), (a, b) => a.mean - b.mean), (s) => `${s.mean}%`],
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold">{data.className}</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi label="Attendance (90 days)" value={pct(avg(values("attendance")))} />
        <Kpi label="Class mean" value={pct(avg(values("mean")))} />
        <Kpi label="Fee arrears" value={`KES ${arrears.toLocaleString()}`} alert={arrears > 0} />
        <Kpi label="Learners" value={students.length} />
      </div>

      <Chart title={`Subject performance${exam ? ` · ${exam.name}` : ""}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bySubject}>
            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
            <YAxis domain={[0, 100]} width={30} tick={{ fontSize: 10 }} />
            <Tooltip />
            <Bar dataKey="mean" name="Class mean %" fill="#f97316" />
          </BarChart>
        </ResponsiveContainer>
      </Chart>

      <div className="grid md:grid-cols-3 gap-4">
        {lists.map(([title, rows, show]) => (
          <Panel key={title} title={title} empty="Nobody to flag.">
            {rows.map((s) => (
              <p key={s.id} className="flex justify-between gap-2"><span>{s.name}</span><b>{show(s)}</b></p>
            ))}
          </Panel>
        ))}
      </div>
    </div>
  );
}
