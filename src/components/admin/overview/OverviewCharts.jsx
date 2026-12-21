// src/components/admin/overview/OverviewCharts.jsx
import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from "recharts";
import { ChartCard, Donut, compact, kes, tooltipStyle } from "./shared";

const GRADE_COLORS = ["#16a34a", "#84cc16", "#f59e0b", "#f97316", "#ef4444"];
const tick = { fontSize: 11, fill: "#64748b" };

export default function OverviewCharts({ data, visibleClasses }) {
  const { kpis } = data;
  const gradeData = Object.entries(data.grades).map(([name, value]) => ({ name, value }));
  const payData = [
    { name: "Cleared", value: data.payStatus.cleared },
    { name: "Partial", value: data.payStatus.partial },
    { name: "Nothing paid", value: data.payStatus.none },
  ];
  const attByClass = visibleClasses.filter((c) => c.attendance !== null).map((c) => ({ name: c.name, value: c.attendance }));

  return (
    <>
      <div className="grid lg:grid-cols-3 gap-6">
        <ChartCard title="Grade distribution" sub={`${kpis.markedStudents} of ${kpis.students} students have approved results`} empty={gradeData.every((g) => !g.value) && "No approved exam results yet"}>
          <Donut data={gradeData} colors={GRADE_COLORS} />
        </ChartCard>
        <ChartCard title="Subject performance" sub="Mean score per subject" empty={data.subjects.length === 0 && "No approved exam results yet"}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.subjects}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={tick} interval={0} />
              <YAxis domain={[0, 100]} tick={tick} />
              <Tooltip formatter={(v) => `${v}%`} contentStyle={tooltipStyle} />
              <Bar dataKey="mean" name="Mean" fill="#f97316" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Fee payment status" sub={data.payStatus.noInvoice ? `Students by payment level · ${data.payStatus.noInvoice} not yet invoiced` : "Students by payment level"} empty={payData.every((p) => !p.value) && "No invoices generated yet"}>
          <Donut data={payData} colors={["#16a34a", "#f59e0b", "#ef4444"]} />
        </ChartCard>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <ChartCard title="Collected vs. arrears by class" sub="KES" empty={visibleClasses.every((c) => c.billed === 0) && "No invoices generated yet"}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={visibleClasses}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={tick} interval={0} />
              <YAxis tick={tick} tickFormatter={compact} />
              <Tooltip formatter={(v) => kes(v)} contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="collected" name="Collected" stackId="a" fill="#f97316" />
              <Bar dataKey="arrears" name="Arrears" stackId="a" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Average attendance by class" sub={`Percent, last ${data.attendanceWindowDays} days, target 90%`} empty={attByClass.length === 0 && "No attendance recorded yet"}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={attByClass} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
              <XAxis type="number" domain={[60, 100]} tick={tick} />
              <YAxis type="category" dataKey="name" width={90} tick={tick} />
              <Tooltip formatter={(v) => `${v}%`} contentStyle={tooltipStyle} />
              <Bar dataKey="value" name="Attendance" radius={[0, 4, 4, 0]}>
                {attByClass.map((d) => (
                  <Cell key={d.name} fill={d.value >= 90 ? "#86efac" : d.value >= data.lowAttendanceThreshold ? "#fdba74" : "#fca5a5"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </>
  );
}
