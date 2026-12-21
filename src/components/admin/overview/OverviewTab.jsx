// src/components/admin/overview/OverviewTab.jsx
import { useEffect, useMemo, useState } from "react";
import { Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid, ComposedChart, Line } from "recharts";
import API from "../../../api/axios";
import { useAuth } from "../../../hooks/useAuth";
import { card, tooltipStyle, kes, compact, gradeOf, Kpi, RateBar } from "./shared";
import OverviewCharts from "./OverviewCharts";
import OverviewLists from "./OverviewLists";

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : w.endsWith("s") ? "es" : "s"}`;
const QUICK = [
  ["fees", "Fees", "fa-wallet"],
  ["results", "Results", "fa-pen-to-square"],
  ["messages", "Message", "fa-paper-plane"],
];

export default function OverviewTab({ classId, onNavigate, onOpenStudent, onOpenFees }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setError("");
    API.get("/admin/overview", { params: classId ? { classId } : {} })
      .then((res) => alive && setData(res.data))
      .catch((err) => alive && setError(err.response?.data?.message || "Failed to load overview"));
    return () => { alive = false; };
  }, [classId]);

  const weekly = useMemo(() => {
    let run = 0;
    return (data?.weekly || []).map((w) => {
      run += w.amount;
      return {
        label: new Date(w.start).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
        weekly: Math.round(w.amount),
        cumulative: Math.round(run),
      };
    });
  }, [data]);

  if (error && !data) return <div className={`${card} p-10 text-center text-sm text-red-600`}>{error}</div>;
  if (!data) return <div className={`${card} p-10 text-center text-sm text-slate-400`}>Loading overview…</div>;

  const { kpis, classTable, alerts } = data;
  const firstName = (user?.fullName || "").split(" ")[0];
  const selected = classTable.find((c) => c.id === classId);
  const visibleClasses = classId ? classTable.filter((c) => c.id === classId) : classTable;

  const items = [];
  const add = (n, icon, tone, title, detail, tab) => { if (n) items.push({ icon, tone, title, detail, tab }); };
  const red = "bg-red-50 text-red-600";
  const orange = "bg-orange-50 text-orange-600";
  add(alerts.classesWithoutTeacher.length, "fa-chalkboard", red,
    `${plural(alerts.classesWithoutTeacher.length, "class")} without a class teacher`, alerts.classesWithoutTeacher.join(", "), "classes");
  add(alerts.overCapacity.length, "fa-triangle-exclamation", red,
    `${plural(alerts.overCapacity.length, "class")} over capacity`, alerts.overCapacity.join(", "), "classes");
  add(alerts.paidNothing, "fa-hand-holding-dollar", red,
    `${plural(alerts.paidNothing, "student")} ${alerts.paidNothing === 1 ? "has" : "have"} paid nothing`, "", "fees");
  add(alerts.lowAttendance, "fa-user-clock", orange,
    `${plural(alerts.lowAttendance, "student")} below ${data.lowAttendanceThreshold}% attendance`, "", "students");
  add(alerts.noMarks, "fa-pen-to-square", orange,
    `${plural(alerts.noMarks, "student")} with no approved results`, "", "results");
  add(alerts.inactiveStaff.length, "fa-user-lock", "bg-blue-50 text-blue-600",
    `${plural(alerts.inactiveStaff.length, "staff account")} deactivated`, alerts.inactiveStaff.join(", "), "staff");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Admin Dashboard</h2>
          <p className="text-xs text-slate-500">
            {firstName ? `Welcome back, ${firstName}. ` : ""}
            {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            {data.academicYear ? ` · ${data.academicYear}` : ""} · {selected?.name || "All classes"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button onClick={() => onNavigate("students")} className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-3 py-2 rounded-lg">
            <i className="fa-solid fa-user-plus mr-1" />Students
          </button>
          {QUICK.map(([tab, label, icon]) => (
            <button key={tab} onClick={() => onNavigate(tab)} className="bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg">
              <i className={`fa-solid ${icon} text-orange-500 mr-1`} />{label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <Kpi label="Students" value={kpis.students} hint={plural(kpis.classes, "class")} icon="fa-user-graduate" tone="blue" />
        <Kpi label="Staff" value={kpis.staffTotal} hint={`${kpis.staffActive} active · ${kpis.staffTotal - kpis.staffActive} inactive`} icon="fa-chalkboard-user" tone="blue"
          bar={kpis.staffTotal ? Math.round((kpis.staffActive / kpis.staffTotal) * 100) : 0} />
        <Kpi label="Billed" value={`KES ${compact(kpis.billed)}`} hint={data.academicYear ? `${data.academicYear} total fees` : "Total fees"} icon="fa-file-invoice" />
        <Kpi label="Collected" value={`KES ${compact(kpis.collected)}`} hint={`${kpis.collectionRate}% collection rate`} icon="fa-coins" tone="green" bar={kpis.collectionRate} />
        <Kpi label="Arrears" value={`KES ${compact(kpis.arrears)}`} hint={`${plural(kpis.owing, "student")} owe`} icon="fa-triangle-exclamation" tone="red"
          bar={kpis.billed ? Math.round((kpis.arrears / kpis.billed) * 100) : 0} />
        <Kpi label="Attendance" value={kpis.attendance === null ? "—" : `${kpis.attendance}%`}
          hint={kpis.meanScore === null ? "No approved results yet" : `Mean score ${kpis.meanScore}%`}
          icon="fa-calendar-check" tone={kpis.attendance >= 90 ? "green" : "orange"} bar={kpis.attendance ?? undefined} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className={`${card} p-5 lg:col-span-2`}>
          <h3 className="font-bold text-sm">Fee collection by week</h3>
          <p className="text-xs text-slate-500">Last 8 weeks, KES (weekly and cumulative)</p>
          <div className="h-64 mt-3">
            {weekly.every((w) => w.weekly === 0) ? (
              <p className="text-xs text-slate-400 flex items-center justify-center h-full">No payments recorded in the last 8 weeks</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={weekly}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={compact} />
                  <Tooltip formatter={(v) => kes(v)} contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="weekly" name="Weekly" fill="#fdba74" radius={[4, 4, 0, 0]} />
                  <Line type="monotone" dataKey="cumulative" name="Cumulative" stroke="#ea580c" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className={`${card} p-5`}>
          <h3 className="font-bold text-sm mb-3">Needs attention</h3>
          {items.length === 0 ? (
            <p className="text-xs text-slate-400">Nothing needs attention right now.</p>
          ) : (
            <div className="space-y-3 text-xs max-h-64 overflow-y-auto">
              {items.map((it) => (
                <button key={it.title} onClick={() => onNavigate(it.tab)} className="flex gap-3 items-start text-left w-full hover:bg-slate-50 rounded-lg p-1.5">
                  <span className={`w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center ${it.tone}`}><i className={`fa-solid ${it.icon}`} /></span>
                  <span className="pt-1.5"><b>{it.title}</b>{it.detail && <span className="block text-slate-500">{it.detail}</span>}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <div className="px-5 py-4">
          <h3 className="font-bold text-sm">Class overview</h3>
          <p className="text-xs text-slate-500">Enrolment, fees, attendance and academic performance per class</p>
        </div>
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              {["Class", "Class teacher", "Enrolment", "Fees collected", "Arrears", "Attendance", "Mean score"].map((h) => (
                <th key={h} className="px-5 py-2.5">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {classTable.length === 0 && (
              <tr><td colSpan={7} className="px-5 py-6 text-center text-slate-400">No classes set up yet</td></tr>
            )}
            {classTable.map((c) => {
              const enrolPct = c.capacity ? Math.round((c.enrolled / c.capacity) * 100) : 0;
              return (
                <tr key={c.id} className={c.id === classId ? "bg-orange-50/60" : "hover:bg-slate-50"}>
                  <td className="px-5 py-2.5 font-semibold">
                    {c.name}
                    <span className="block text-[10px] font-normal text-slate-400 capitalize">{c.level}</span>
                  </td>
                  <td className="px-5 py-2.5">
                    {c.teachers.length === 0 && <span className="text-red-600 font-semibold">Unassigned</span>}
                    {c.teachers.map((t, i) => (
                      <span key={i} className="block">{t.name}{t.stream && <span className="text-slate-400"> · {t.stream}</span>}</span>
                    ))}
                    {c.teachers.length > 0 && c.hasTeacherGap && <span className="block text-[10px] text-red-600 font-semibold">Some streams unassigned</span>}
                  </td>
                  <td className="px-5 py-2.5 w-40">
                    <div className="text-[10px] text-slate-500 mb-1">{c.enrolled}{c.capacity ? ` / ${c.capacity} seats` : " students"}</div>
                    {c.capacity ? <RateBar pct={enrolPct} color={enrolPct > 100 ? "bg-red-500" : "bg-blue-500"} /> : null}
                  </td>
                  <td className="px-5 py-2.5 w-40">
                    {c.collectionRate === null ? (
                      <span className="text-slate-400">No invoices</span>
                    ) : (
                      <RateBar pct={c.collectionRate} color={c.collectionRate >= 70 ? "bg-emerald-500" : "bg-orange-400"} />
                    )}
                  </td>
                  <td className={`px-5 py-2.5 font-semibold ${c.arrears > 0 ? "text-red-600" : "text-slate-500"}`}>{kes(c.arrears)}</td>
                  <td className="px-5 py-2.5">
                    {c.attendance === null ? (
                      <span className="text-slate-400">—</span>
                    ) : (
                      <span className={`px-2 py-0.5 rounded-full font-semibold ${
                        c.attendance >= 90 ? "bg-emerald-50 text-emerald-700" : c.attendance >= data.lowAttendanceThreshold ? "bg-orange-50 text-orange-700" : "bg-red-50 text-red-700"
                      }`}>{c.attendance}%</span>
                    )}
                  </td>
                  <td className="px-5 py-2.5 font-semibold">
                    {c.meanScore === null ? "—" : `${c.meanScore}% (${gradeOf(c.meanScore)})`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <OverviewCharts data={data} visibleClasses={visibleClasses} />
      <OverviewLists data={data} onNavigate={onNavigate} onOpenStudent={onOpenStudent} onOpenFees={onOpenFees} />
    </div>
  );
}
