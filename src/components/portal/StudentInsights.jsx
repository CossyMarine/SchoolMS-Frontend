import { useEffect, useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from "recharts";
import API from "../../api/axios";

const tick = { fontSize: 10, fill: "#64748b" };
const short = (v) => (String(v).length > 10 ? `${String(v).slice(0, 9)}…` : v);

function Graph({ title, hint, data, xKey, lines, empty }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 min-w-0">
      <h3 className="font-bold text-sm text-slate-900">{title}</h3>
      <p className="text-xs text-slate-500 mb-3">{hint}</p>
      {!data.length ? (
        <p className="h-40 flex items-center justify-center text-xs text-slate-400 bg-slate-50 rounded-xl">{empty}</p>
      ) : (
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey={xKey} tick={tick} tickFormatter={short} tickLine={false} axisLine={false} padding={{ left: 16, right: 16 }} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={tick} tickLine={false} axisLine={false} />
              <Tooltip formatter={(v) => `${v}%`} contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0", fontSize: 12 }} />
              {lines.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />}
              {lines.map(([key, name, color]) => (
                <Line key={key} type="monotone" dataKey={key} name={name} stroke={color} strokeWidth={3}
                  dot={{ r: 4, fill: "#fff", strokeWidth: 2 }} activeDot={{ r: 6 }} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

const EMPTY = { attendance: [], trend: [], subjects: [] };
const COMPARE = [["student", "Student", "#f97316"], ["classMean", "Class average", "#94a3b8"]];

export default function StudentInsights({ studentId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    API.get(`/students/${studentId}/insights`)
      .then((res) => alive && setData({ ...EMPTY, ...res.data }))
      .catch(() => alive && setData(EMPTY));
    return () => { alive = false; };
  }, [studentId]);

  if (!data) return <div className="h-60 rounded-2xl bg-slate-100 animate-pulse" />;

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Graph title="Performance trend" hint="Average across published exams" data={data.trend} xKey="name"
        lines={COMPARE} empty="Appears once results are published." />
      <Graph title="Subjects" hint={data.latestExam || "Latest exam"} data={data.subjects} xKey="name"
        lines={COMPARE} empty="Appears once results are published." />
      <div className="lg:col-span-2 min-w-0">
        <Graph title="Attendance" hint="Percentage of days present, by month" data={data.attendance} xKey="month"
          lines={[["pct", "Attendance", "#10b981"]]} empty="No attendance recorded yet." />
      </div>
    </div>
  );
}
