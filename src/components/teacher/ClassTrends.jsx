import { useEffect, useState } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import API from "../../api/axios";
import { Chart } from "./Cards";

const tick = { fontSize: 10 };

export default function ClassTrends() {
  const [data, setData] = useState(null);

  useEffect(() => {
    API.get("/teachers/my-class/trends").then((res) => setData(res.data)).catch(() => {});
  }, []);

  if (!data) return null;

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <Chart title="Class mean by term">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.terms}>
            <XAxis dataKey="name" tick={tick} />
            <YAxis domain={[0, 100]} width={30} tick={tick} />
            <Tooltip />
            <Legend />
            <Line dataKey="classMean" name="Your class" stroke="#f97316" strokeWidth={2} />
            <Line dataKey="schoolMean" name="School average" stroke="#94a3b8" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </Chart>
      <Chart title="Attendance, last 10 recorded days">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.attendance}>
            <XAxis dataKey="date" tick={tick} />
            <YAxis domain={[0, 100]} width={30} tick={tick} />
            <Tooltip />
            <Bar dataKey="pct" name="Present %" fill="#10b981" />
          </BarChart>
        </ResponsiveContainer>
      </Chart>
    </div>
  );
}
