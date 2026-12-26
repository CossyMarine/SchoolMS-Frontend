import { useEffect, useMemo, useState } from "react";
import { Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid, ComposedChart, Line } from "recharts";
import API from "../../../api/axios";
import { card, tooltipStyle, kes, compact, gradeOf, Kpi, RateBar } from "./shared";
import OverviewToolbar from "./OverviewToolbar";
import OverviewCharts from "./OverviewCharts";
import OverviewLists from "./OverviewLists";

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : w.endsWith("s") ? "es" : "s"}`;
const PERIODS = [["year", "This Year"], ["t1", "Term 1"], ["t2", "Term 2"], ["t3", "Term 3"], ["today", "Today"], ["custom", "Custom"]];
const WAVES = [
  ["M-80 95 C180 15 390 225 690 120 S1210 210 1520 90", 0.22],
  ["M-80 132 C210 55 420 262 720 158 S1235 245 1520 128", 0.12],
  ["M-80 490 C230 390 490 610 810 495 S1290 565 1520 475", 0.18],
  ["M-80 830 C250 740 520 925 850 815 S1315 885 1520 795", 0.22],
  ["M-80 868 C280 782 550 955 880 852 S1340 918 1520 834", 0.12],
];
const dateInput = "bg-[#FFFBF7] border border-[#F2E7DD] rounded-lg px-2.5 py-1.5 text-xs";

export default function OverviewTab({ classes, classId, onClassChange, onNavigate, onOpenStudent, onOpenFees }) {
  const [data, setData] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [periodError, setPeriodError] = useState("");
  const [period, setPeriod] = useState("year");
  const [draft, setDraft] = useState({ from: "", to: "" });
  const [range, setRange] = useState({ from: "", to: "" });

  useEffect(() => {
    let alive = true;
    setError("");
    API.get("/admin/overview", { params: classId ? { classId } : {} })
      .then((res) => alive && setData(res.data))
      .catch((err) => alive && setError(err.response?.data?.message || "Failed to load overview"));
    return () => { alive = false; };
  }, [classId]);

  useEffect(() => {
    let alive = true;
    setSummary(null);
    setPeriodError("");
    if (period === "custom" && (!range.from || !range.to)) return;
    API.get("/admin/overview/period", {
      params: { period, ...(period === "custom" ? range : {}), ...(classId ? { classId } : {}) },
    })
      .then((res) => alive && setSummary(res.data))
      .catch((err) => alive && setPeriodError(err.response?.data?.message || "Failed to load this period"));
    return () => { alive = false; };
  }, [period, range, classId]);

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

  const { classTable, alerts } = data;
  const p = summary;
  const byDate = period === "today" || period === "custom";

  const items = [];
  const add = (n, icon, title, detail, tab) => { if (n) items.push({ icon, title, detail, tab }); };
  add(alerts.classesWithoutTeacher.length, "fa-chalkboard",
    `${plural(alerts.classesWithoutTeacher.length, "class")} without a class teacher`, alerts.classesWithoutTeacher.join(", "), "classes");
  add(alerts.overCapacity.length, "fa-triangle-exclamation",
    `${plural(alerts.overCapacity.length, "class")} over capacity`, alerts.overCapacity.join(", "), "classes");
  add(alerts.paidNothing, "fa-hand-holding-dollar",
    `${plural(alerts.paidNothing, "student")} ${alerts.paidNothing === 1 ? "has" : "have"} paid nothing`, "", "fees");
  add(alerts.lowAttendance, "fa-user-clock",
    `${plural(alerts.lowAttendance, "student")} below ${data.lowAttendanceThreshold}% attendance`, "", "students");
  add(alerts.noMarks, "fa-pen-to-square", `${plural(alerts.noMarks, "student")} with no approved results`, "", "results");
  add(alerts.inactiveStaff.length, "fa-user-lock",
    `${plural(alerts.inactiveStaff.length, "staff account")} deactivated`, alerts.inactiveStaff.join(", "), "staff");

  return (
    <>
      <svg className="fixed inset-0 w-full h-full pointer-events-none print:hidden" viewBox="0 0 1440 960" fill="none" preserveAspectRatio="none" aria-hidden="true">
        {WAVES.map(([d, o]) => <path key={d} d={d} stroke="#FF6B1A" strokeOpacity={o} strokeWidth="2" />)}
      </svg>

      <div className="relative space-y-5">
        <div className={`${card} relative z-10 px-5 py-4 space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">School Overview</h2>
              <p className="text-xs text-stone-400">{data.academicYear || "No current academic year"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <OverviewToolbar classes={classes} classId={classId} onClassChange={onClassChange} onOpenStudent={onOpenStudent} />
              <button onClick={() => onNavigate("students")} className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-4 py-2 rounded-xl">
                <i className="fa-solid fa-plus mr-1.5" />New admission
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFE4DA] print:hidden">
            <div className="flex flex-wrap gap-1 p-1 bg-[#FFFBF7] border border-[#F2E7DD] rounded-xl text-xs font-bold">
              {PERIODS.map(([key, label]) => (
                <button key={key} onClick={() => setPeriod(key)}
                  className={`px-3 py-1.5 rounded-lg border ${period === key ? "bg-white text-orange-700 border-[#EFE4DA]" : "border-transparent text-stone-600"}`}>
                  {label}
                </button>
              ))}
            </div>
            {period === "custom" && (
              <div className="flex flex-wrap items-center gap-2">
                <input type="date" aria-label="From" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} className={dateInput} />
                <input type="date" aria-label="To" value={draft.to} min={draft.from} onChange={(e) => setDraft({ ...draft, to: e.target.value })} className={dateInput} />
                <button disabled={!draft.from || !draft.to} onClick={() => setRange(draft)}
                  className="bg-orange-500 disabled:opacity-50 text-white text-xs font-bold px-3 py-1.5 rounded-lg">Apply</button>
              </div>
            )}
          </div>
          {periodError && <p role="alert" className="text-xs font-semibold text-red-600">{periodError}</p>}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi label="Enrolled" icon="fa-user-graduate" value={p ? p.students.toLocaleString() : "—"}
            hint={p ? `+${p.admitted} admitted in period` : ""} />
          <Kpi label="Fees collected" icon="fa-coins" value={p ? `KES ${compact(p.collected)}` : "—"}
            hint={!p ? "" : p.collectionRate === null ? (byDate ? "Received in these dates" : "Nothing billed yet") : `${p.collectionRate}% of KES ${compact(p.billed)} billed`} />
          <Kpi label="Attendance" icon="fa-clipboard-check" value={p?.attendance == null ? "—" : `${p.attendance}%`}
            hint={p?.absentPerDay == null ? "No attendance recorded" : `${p.absentPerDay} avg absent per day`} />
          <Kpi label="Fee arrears" icon="fa-file-invoice-dollar" value={p ? `KES ${compact(p.arrears)}` : "—"}
            hint={p ? `${p.owing} balances open${byDate ? " this year" : ""}` : ""} />
        </div>

        <OverviewCharts data={data} summary={p} />
        <OverviewLists data={data} summary={p} onNavigate={onNavigate} onOpenStudent={onOpenStudent} onOpenFees={onOpenFees} />

        <div className="grid lg:grid-cols-3 gap-6">
          <div className={`${card} p-5 lg:col-span-2`}>
            <h3 className="font-extrabold text-sm">Fee collection by week</h3>
            <p className="text-xs text-slate-500">Last 8 weeks, KES</p>
            <div className="h-64 mt-3">
              {weekly.every((w) => w.weekly === 0) ? (
                <p className="text-xs text-slate-400 flex items-center justify-center h-full">No payments recorded in the last 8 weeks</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={weekly}>
                    <CartesianGrid vertical={false} stroke="#F5EAE0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={compact} />
                    <Tooltip formatter={(v) => kes(v)} contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="weekly" name="Weekly" fill="#FDBA74" radius={[6, 6, 0, 0]} />
                    <Line type="monotone" dataKey="cumulative" name="Cumulative" stroke="#EA560C" strokeWidth={2} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className={`${card} p-5`}>
            <h3 className="font-extrabold text-sm mb-3">Needs attention</h3>
            {items.length === 0 ? (
              <p className="text-xs text-slate-400">Nothing needs attention right now.</p>
            ) : (
              <div className="space-y-2 text-xs max-h-64 overflow-y-auto">
                {items.map((it) => (
                  <button key={it.title} onClick={() => onNavigate(it.tab)} className="flex gap-3 items-start text-left w-full hover:bg-orange-50 rounded-lg p-1.5">
                    <span className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center bg-orange-50 text-orange-600"><i className={`fa-solid ${it.icon}`} /></span>
                    <span className="pt-1.5"><b>{it.title}</b>{it.detail && <span className="block text-slate-500">{it.detail}</span>}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={`${card} overflow-x-auto`}>
          <div className="px-5 py-4">
            <h3 className="font-extrabold text-sm">Class overview</h3>
          </div>
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="text-stone-400 uppercase border-y border-[#EFE4DA]">
              <tr>
                {["Class", "Class teacher", "Enrolment", "Fees collected", "Arrears", "Attendance", "Mean score"].map((h) => (
                  <th key={h} className="px-5 py-2.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE4DA]">
              {classTable.length === 0 && (
                <tr><td colSpan={7} className="px-5 py-6 text-center text-slate-400">No classes set up yet</td></tr>
              )}
              {classTable.map((c) => (
                <tr key={c.id} className={c.id === classId ? "bg-orange-50" : "hover:bg-orange-50/40"}>
                  <td className="px-5 py-2.5 font-semibold">{c.name}
                    <span className="block text-[10px] font-normal text-slate-400 capitalize">{c.level}</span>
                  </td>
                  <td className="px-5 py-2.5">
                    {c.teachers.length === 0 && <span className="text-red-600 font-semibold">Unassigned</span>}
                    {c.teachers.map((t, i) => (
                      <span key={i} className="block">{t.name}{t.stream && <span className="text-slate-400"> · {t.stream}</span>}</span>
                    ))}
                    {c.teachers.length > 0 && c.hasTeacherGap && <span className="block text-[10px] text-red-600">Some streams unassigned</span>}
                  </td>
                  <td className="px-5 py-2.5 w-40">
                    <div className="text-[10px] text-slate-500 mb-1">{c.enrolled}{c.capacity ? ` / ${c.capacity} seats` : " students"}</div>
                    {c.capacity ? <RateBar pct={Math.round((c.enrolled / c.capacity) * 100)} color={c.enrolled > c.capacity ? "bg-red-500" : "bg-orange-500"} /> : null}
                  </td>
                  <td className="px-5 py-2.5 w-40">
                    {c.collectionRate === null ? <span className="text-slate-400">No invoices</span>
                      : <RateBar pct={c.collectionRate} color={c.collectionRate >= 70 ? "bg-emerald-500" : "bg-orange-400"} />}
                  </td>
                  <td className={`px-5 py-2.5 font-semibold ${c.arrears > 0 ? "text-amber-700" : "text-slate-500"}`}>{kes(c.arrears)}</td>
                  <td className="px-5 py-2.5">{c.attendance === null ? "—" : `${c.attendance}%`}</td>
                  <td className="px-5 py-2.5 font-semibold">{c.meanScore === null ? "—" : `${c.meanScore}% (${gradeOf(c.meanScore)})`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
