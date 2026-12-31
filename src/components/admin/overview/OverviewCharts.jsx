import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from "recharts";
import { ChartCard, Donut, compact, kes, tooltipStyle } from "./shared";

const tick = { fontSize: 11, fill: "#65554B" };
const grid = "#F5EAE0";

export default function OverviewCharts({ data, summary }) {
  const subjects = summary?.subjects || [];
  const fees = summary?.classFees || [];
  const loading = !summary && "No data for this period yet";
  const split = [{ name: "Collected", value: summary?.collected || 0 }, { name: "Arrears", value: summary?.arrears || 0 }];
  const grades = Object.entries(data.grades).map(([name, value]) => ({ name, value }));
  const pay = [
    { name: "Cleared", value: data.payStatus.cleared },
    { name: "Partial", value: data.payStatus.partial },
    { name: "Nothing paid", value: data.payStatus.none },
  ];
  const attendance = data.classTable.filter((c) => c.attendance !== null).map((c) => ({ name: c.name, value: c.attendance }));

  return (
    <>
      <div className="grid xl:grid-cols-12 gap-5">
        <ChartCard className="xl:col-span-4" title="Subject performance" sub="Mean scores (%)"
          empty={loading || (!subjects.length && "No approved results in this period")}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={subjects}>
              <CartesianGrid vertical={false} stroke={grid} />
              <XAxis dataKey="name" tick={tick} />
              <YAxis domain={[0, 100]} tick={tick} width={32} />
              <Tooltip formatter={(v) => `${v}%`} contentStyle={tooltipStyle} />
              <Bar dataKey="mean" name="Mean" fill="#FF6B1A" radius={[6, 6, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard className="xl:col-span-5" title="Collected vs. arrears by class" sub="KES"
          empty={loading || (fees.every((c) => !c.collected && !c.arrears) && "No fee records in this period")}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={fees}>
              <CartesianGrid vertical={false} stroke={grid} />
              <XAxis dataKey="name" tick={tick} />
              <YAxis tick={tick} tickFormatter={compact} width={40} />
              <Tooltip formatter={(v) => kes(v)} contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="collected" name="Collected" stackId="a" fill="#FF6B1A" maxBarSize={28} />
              <Bar dataKey="arrears" name="Arrears" stackId="a" fill="#FCD34D" radius={[6, 6, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard className="xl:col-span-3" title="Collection ratio" sub="Paid vs. open balance"
          empty={loading || (split.every((s) => !s.value) && "Nothing to compare yet")}>
          <Donut data={split} colors={["#FF6B1A", "#FDE68A"]} />
        </ChartCard>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <ChartCard title="Subject grade distribution" sub="Approved results" empty={grades.every((g) => !g.value) && "No approved exam results yet"}>
          <Donut data={grades} colors={["#16A34A", "#84CC16", "#F59E0B", "#F97316", "#EF4444", "#0EA5E9", "#6366F1", "#64748B"]} />
        </ChartCard>
        <ChartCard title="Fee payment status" sub="Students by payment level" empty={pay.every((x) => !x.value) && "No invoices generated yet"}>
          <Donut data={pay} colors={["#16A34A", "#F59E0B", "#EF4444"]} />
        </ChartCard>
        <ChartCard title="Attendance by class" sub={`Percent, last ${data.attendanceWindowDays} days`} empty={!attendance.length && "No attendance recorded yet"}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={attendance} layout="vertical">
              <XAxis type="number" domain={[0, 100]} tick={tick} />
              <YAxis type="category" dataKey="name" width={80} tick={tick} />
              <Tooltip formatter={(v) => `${v}%`} contentStyle={tooltipStyle} />
              <Bar dataKey="value" name="Attendance" radius={[0, 6, 6, 0]}>
                {attendance.map((d) => <Cell key={d.name} fill={d.value >= data.lowAttendanceThreshold ? "#FF6B1A" : "#FCA5A5"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </>
  );
}
