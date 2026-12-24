// src/components/portal/StudentInsights.jsx
import { useEffect, useState } from "react";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid,
} from "recharts";
import API from "../../api/axios";

const tick = { fontSize: 11, fill: "#64748b" };

function Card({ title, empty, children }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="font-bold text-sm mb-3">{title}</h3>
      {empty ? (
        <p className="text-xs text-gray-400">{empty}</p>
      ) : (
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

// shared grid, axes and tooltip for all three charts
const frame = (xKey) => [
  <CartesianGrid key="g" strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />,
  <XAxis key="x" dataKey={xKey} tick={tick} />,
  <YAxis key="y" domain={[0, 100]} tick={tick} width={30} />,
  <Tooltip key="t" formatter={(v) => `${v}%`} />,
];

export default function StudentInsights({ studentId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    API.get(`/students/${studentId}/insights`)
      .then((res) => alive && setData(res.data))
      .catch(() => alive && setData({ attendance: [], trend: [], subjects: [] }));
    return () => { alive = false; };
  }, [studentId]);

  if (!data) return <p className="text-xs text-gray-400">Loading…</p>;

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="lg:col-span-2">
        <Card
          title={`Latest scores vs. class average${data.latestExam ? ` · ${data.latestExam}` : ""}`}
          empty={!data.subjects.length && "No published results yet."}
        >
          <BarChart data={data.subjects}>
            {frame("name")}
            <Legend />
            <Bar dataKey="student" name="Student" fill="#f97316" />
            <Bar dataKey="classMean" name="Class average" fill="#cbd5e1" />
          </BarChart>
        </Card>
      </div>
      <Card title="Performance trend" empty={!data.trend.length && "No published results yet."}>
        <LineChart data={data.trend}>
          {frame("name")}
          <Legend />
          <Line dataKey="student" name="Student" stroke="#f97316" strokeWidth={2} />
          <Line dataKey="classMean" name="Class average" stroke="#94a3b8" strokeWidth={2} />
        </LineChart>
      </Card>
      <Card title="Attendance by month" empty={!data.attendance.length && "No attendance recorded yet."}>
        <BarChart data={data.attendance}>
          {frame("month")}
          <Bar dataKey="pct" name="Attendance" fill="#10b981" />
        </BarChart>
      </Card>
    </div>
  );
}
