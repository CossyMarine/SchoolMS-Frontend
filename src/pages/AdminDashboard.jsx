// src/pages/AdminDashboard.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend,
  ResponsiveContainer, CartesianGrid, ComposedChart, Line,
} from "recharts";
import { useAuth } from "../hooks/useAuth";
import API from "../api/axios";
import DashboardShell from "../components/DashboardShell";
import StudentsTable from "../components/admin/StudentsTable";
import FeesTab from "../components/admin/FeesTab";
import StaffTab from "../components/admin/StaffTab";
import ClassesTab from "../components/admin/ClassesTab";
import MessagesTab from "../components/admin/MessagesTab";
import SettingsTab from "../components/admin/SettingsTab";
import ExamsTab from "../components/admin/exams/ExamsTab";
import BookCatalog from "../components/library/BookCatalog";
import OutstandingBooks from "../components/library/OutstandingBooks";
import SubjectsTab from "../components/admin/SubjectsTab";

const NAV_ITEMS = [
  { key: "overview", label: "Overview", icon: "fa-chart-pie" },
  { key: "students", label: "Students", icon: "fa-user-graduate" },
  { key: "staff", label: "Staff & Roles", icon: "fa-user-shield" },
  { key: "classes", label: "Classes", icon: "fa-school" },
  { key: "subjects", label: "Subjects", icon: "fa-book-open" },
  { key: "fees", label: "Fees & Arrears", icon: "fa-wallet" },
  { key: "messages", label: "Messages", icon: "fa-paper-plane" },
  { key: "results", label: "Exam Results", icon: "fa-square-poll-vertical" },
  { key: "library", label: "Library", icon: "fa-book-bookmark" },
  { key: "settings", label: "Settings", icon: "fa-gear" },
];

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState("overview");
  const [classId, setClassId] = useState("");
  const [classes, setClasses] = useState([]);

  useEffect(() => {
    API.get("/classes")
      .then((res) => setClasses(res.data.classes || []))
      .catch(() => {});
  }, []);

  const headerSlot =
    tab === "overview" ? (
      <OverviewToolbar classes={classes} classId={classId} onClassChange={setClassId} onOpenStudents={() => setTab("students")} />
    ) : null;

  return (
    <DashboardShell
      brandLabel="Admin Portal"
      navItems={NAV_ITEMS}
      activeTab={tab}
      onTabChange={setTab}
      userName={user?.fullName}
      userSubtitle="School Administrator"
      onLogout={logout}
      headerSlot={headerSlot}
    >
      {tab === "overview" && <OverviewTab classId={classId} onNavigate={setTab} />}
      {tab === "students" && <StudentsTable />}
      {tab === "fees" && <FeesTab />}
      {tab === "staff" && <StaffTab />}
      {tab === "classes" && <ClassesTab />}
      {tab === "subjects" && <SubjectsTab />}
      {tab === "messages" && <MessagesTab />}
      {tab === "results" && <ExamsTab />}
      {tab === "library" && <LibraryTab />}
      {tab === "settings" && <SettingsTab />}
    </DashboardShell>
  );
}

/* ----------------------------- helpers ----------------------------- */

const kes = (n) => `KES ${Math.round(n || 0).toLocaleString()}`;
const compact = (n) => {
  n = Math.round(n || 0);
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return String(n);
};
const gradeOf = (m) => (m >= 80 ? "A" : m >= 70 ? "B" : m >= 60 ? "C" : m >= 50 ? "D" : "E");
const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} hr ago`;
  return `${Math.round(m / 1440)} d ago`;
};
const humanize = (code = "") => {
  const s = code.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const GRADE_COLORS = ["#16a34a", "#84cc16", "#f59e0b", "#f97316", "#ef4444"];
const tooltipStyle = { borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 };
const card = "bg-white rounded-xl border border-slate-200";

function Bar2({ pct, color = "bg-orange-500" }) {
  return (
    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden w-full">
      <div className={`h-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

function RateBar({ pct, color }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1"><Bar2 pct={pct} color={color} /></div>
      <span className="w-9 text-right font-semibold">{pct}%</span>
    </div>
  );
}

const TONES = {
  orange: ["bg-orange-50 text-orange-600", "bg-orange-400"],
  red: ["bg-red-50 text-red-600", "bg-red-500"],
  green: ["bg-emerald-50 text-emerald-600", "bg-emerald-500"],
  blue: ["bg-blue-50 text-blue-600", "bg-blue-500"],
};

function Kpi({ label, value, hint, icon, tone = "orange", bar }) {
  const [iconCls, barCls] = TONES[tone];
  return (
    <div className={`${card} p-4`}>
      <div className="flex items-start justify-between">
        <p className="text-[11px] font-semibold text-slate-500 uppercase">{label}</p>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${iconCls}`}>
          <i className={`fa-solid ${icon}`} />
        </div>
      </div>
      <h3 className="text-2xl font-bold mt-1">{value}</h3>
      {hint && <p className="text-xs text-slate-500 mt-0.5">{hint}</p>}
      {bar !== undefined && (
        <div className="mt-3"><Bar2 pct={bar} color={barCls} /></div>
      )}
    </div>
  );
}

function ChartCard({ title, sub, className = "", children, empty }) {
  return (
    <div className={`${card} p-5 ${className}`}>
      <h3 className="font-bold text-sm">{title}</h3>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
      <div className="h-56 mt-3">
        {empty ? (
          <p className="text-xs text-slate-400 flex items-center justify-center h-full text-center px-6">{empty}</p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function Donut({ data, colors }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="#fff">
          {data.map((d, i) => <Cell key={d.name} fill={colors[i % colors.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

/* ----------------------------- header toolbar ----------------------------- */

function OverviewToolbar({ classes, classId, onClassChange, onOpenStudents }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    const term = q.trim();
    if (!term) { setResults([]); return; }
    const t = setTimeout(() => {
      API.get("/students", { params: { search: escapeRegex(term) } })
        .then((res) => setResults((res.data.students || []).slice(0, 6)))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const close = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  return (
    <>
      <div ref={wrapRef} className="relative flex-1 max-w-md">
        <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search name or admission no..."
          className="w-full pl-9 pr-3 py-2 bg-slate-100 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-400"
        />
        {open && q.trim() && (
          <div className="absolute top-full mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden">
            {results.length === 0 ? (
              <p className="px-3 py-2 text-xs text-slate-500">No match</p>
            ) : (
              results.map((s) => (
                <button
                  key={s._id}
                  onClick={() => { setOpen(false); setQ(""); onOpenStudents(); }}
                  className="block w-full text-left px-3 py-2 text-xs hover:bg-orange-50"
                >
                  <b>{s.admissionNumber}</b> · {s.firstName} {s.lastName}{" "}
                  <span className="text-slate-400">{s.class?.name}{s.stream ? ` ${s.stream}` : ""}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>
      <select
        value={classId}
        onChange={(e) => onClassChange(e.target.value)}
        className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium"
      >
        <option value="">All classes</option>
        {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
      </select>
    </>
  );
}

/* ----------------------------- overview ----------------------------- */

function OverviewTab({ classId, onNavigate }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setError("");
    API.get("/admin/overview", { params: classId ? { classId } : {} })
      .then((res) => { if (alive) setData(res.data); })
      .catch((err) => { if (alive) setError(err.response?.data?.message || "Failed to load overview"); });
    return () => { alive = false; };
  }, [classId]);

  const weekly = useMemo(() => {
    if (!data) return [];
    let run = 0;
    return data.weekly.map((w) => {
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

  const gradeData = Object.entries(data.grades).map(([name, value]) => ({ name, value }));
  const gradeTotal = gradeData.reduce((a, g) => a + g.value, 0);
  const payData = [
    { name: "Cleared", value: data.payStatus.cleared },
    { name: "Partial", value: data.payStatus.partial },
    { name: "Nothing paid", value: data.payStatus.none },
  ];
  const payTotal = payData.reduce((a, g) => a + g.value, 0);
  const attByClass = visibleClasses.filter((c) => c.attendance !== null).map((c) => ({ name: c.name, value: c.attendance }));

  /* needs-attention list */
  const items = [];
  const add = (n, icon, tone, body, tab) => { if (n) items.push({ icon, tone, body, tab }); };
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  add(alerts.classesWithoutTeacher.length, "fa-chalkboard", "bg-red-50 text-red-600",
    <><b>{plural(alerts.classesWithoutTeacher.length, "class")} without a class teacher</b><br /><span className="text-slate-500">{alerts.classesWithoutTeacher.join(", ")}</span></>, "classes");
  add(alerts.overCapacity.length, "fa-triangle-exclamation", "bg-red-50 text-red-600",
    <><b>{plural(alerts.overCapacity.length, "class")} over capacity</b><br /><span className="text-slate-500">{alerts.overCapacity.join(", ")}</span></>, "classes");
  add(alerts.paidNothing, "fa-hand-holding-dollar", "bg-red-50 text-red-600",
    <b>{plural(alerts.paidNothing, "student")} {alerts.paidNothing === 1 ? "has" : "have"} paid nothing</b>, "fees");
  add(alerts.lowAttendance, "fa-user-clock", "bg-orange-50 text-orange-600",
    <b>{plural(alerts.lowAttendance, "student")} below {data.lowAttendanceThreshold}% attendance</b>, "students");
  add(alerts.noMarks, "fa-pen-to-square", "bg-orange-50 text-orange-600",
    <b>{plural(alerts.noMarks, "student")} with no approved results</b>, "results");
  add(alerts.inactiveStaff.length, "fa-user-lock", "bg-blue-50 text-blue-600",
    <><b>{plural(alerts.inactiveStaff.length, "staff account")} deactivated</b><br /><span className="text-slate-500">{alerts.inactiveStaff.join(", ")}</span></>, "staff");

  return (
    <div className="space-y-6">
      {/* heading + quick actions */}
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
          <button onClick={() => onNavigate("fees")} className="bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg">
            <i className="fa-solid fa-wallet text-orange-500 mr-1" />Fees
          </button>
          <button onClick={() => onNavigate("results")} className="bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg">
            <i className="fa-solid fa-pen-to-square text-orange-500 mr-1" />Results
          </button>
          <button onClick={() => onNavigate("messages")} className="bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg">
            <i className="fa-solid fa-paper-plane text-orange-500 mr-1" />Message
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <Kpi label="Students" value={kpis.students} hint={plural(kpis.classes, "class").replace("classs", "class")} icon="fa-user-graduate" tone="blue" />
        <Kpi label="Staff" value={kpis.staffTotal} hint={`${kpis.staffActive} active · ${kpis.staffTotal - kpis.staffActive} inactive`} icon="fa-chalkboard-user" tone="blue"
          bar={kpis.staffTotal ? Math.round((kpis.staffActive / kpis.staffTotal) * 100) : 0} />
        <Kpi label="Billed" value={`KES ${compact(kpis.billed)}`} hint={data.academicYear ? `${data.academicYear} total fees` : "Total fees"} icon="fa-file-invoice" />
        <Kpi label="Collected" value={`KES ${compact(kpis.collected)}`} hint={`${kpis.collectionRate}% collection rate`} icon="fa-coins" tone="green" bar={kpis.collectionRate} />
        <Kpi label="Arrears" value={`KES ${compact(kpis.arrears)}`} hint={`${plural(kpis.owing, "student")} owe`} icon="fa-triangle-exclamation" tone="red"
          bar={kpis.billed ? Math.round((kpis.arrears / kpis.billed) * 100) : 0} />
        <Kpi label="Attendance" value={kpis.attendance === null ? "—" : `${kpis.attendance}%`}
          hint={kpis.meanScore === null ? "No approved results yet" : `Mean score ${kpis.meanScore}%`}
          icon="fa-calendar-check" tone={kpis.attendance !== null && kpis.attendance >= 90 ? "green" : "orange"} bar={kpis.attendance ?? undefined} />
      </div>

      {/* trend + needs attention */}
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
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-sm">Needs attention</h3>
            {items.length > 0 && (
              <span className="text-[11px] font-semibold bg-red-50 text-red-600 px-2 py-0.5 rounded-full">{plural(items.length, "item")}</span>
            )}
          </div>
          {items.length === 0 ? (
            <p className="text-xs text-slate-400">Nothing needs attention right now.</p>
          ) : (
            <div className="space-y-3 text-xs max-h-64 overflow-y-auto">
              {items.map((it, i) => (
                <button key={i} onClick={() => onNavigate(it.tab)} className="flex gap-3 items-start text-left w-full hover:bg-slate-50 rounded-lg p-1.5 -m-1.5">
                  <span className={`w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center ${it.tone}`}><i className={`fa-solid ${it.icon}`} /></span>
                  <span className="pt-1.5">{it.body}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* class overview */}
      <div className={`${card} overflow-x-auto`}>
        <div className="px-5 py-4">
          <h3 className="font-bold text-sm">Class overview</h3>
          <p className="text-xs text-slate-500">Enrolment, fees, attendance and academic performance per class</p>
        </div>
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-5 py-2.5">Class</th>
              <th className="px-5 py-2.5">Class teacher</th>
              <th className="px-5 py-2.5 w-40">Enrolment</th>
              <th className="px-5 py-2.5 w-40">Fees collected</th>
              <th className="px-5 py-2.5">Arrears</th>
              <th className="px-5 py-2.5">Attendance</th>
              <th className="px-5 py-2.5">Mean score</th>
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
                    {c.teachers.length > 0 ? (
                      c.teachers.map((t, i) => (
                        <span key={i} className="block">{t.name}{t.stream ? <span className="text-slate-400"> · {t.stream}</span> : null}</span>
                      ))
                    ) : (
                      <span className="text-red-600 font-semibold">Unassigned</span>
                    )}
                    {c.teachers.length > 0 && c.hasTeacherGap && <span className="block text-[10px] text-red-600 font-semibold">Some streams unassigned</span>}
                  </td>
                  <td className="px-5 py-2.5">
                    <div className="text-[10px] text-slate-500 mb-1">{c.enrolled}{c.capacity ? ` / ${c.capacity} seats` : " students"}</div>
                    {c.capacity ? <RateBar pct={enrolPct} color={enrolPct > 100 ? "bg-red-500" : "bg-blue-500"} /> : <div className="h-1.5" />}
                  </td>
                  <td className="px-5 py-2.5">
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
                    {c.meanScore === null ? <span className="text-slate-400 font-normal">—</span> : <>{c.meanScore}% <span className="text-slate-400 font-normal">({gradeOf(c.meanScore)})</span></>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* grades / subjects / payment status */}
      <div className="grid lg:grid-cols-3 gap-6">
        <ChartCard title="Grade distribution" sub={`${kpis.markedStudents} of ${kpis.students} students have approved results`} empty={gradeTotal === 0 && "No approved exam results yet"}>
          <Donut data={gradeData} colors={GRADE_COLORS} />
        </ChartCard>
        <ChartCard title="Subject performance" sub="Mean score per subject" empty={data.subjects.length === 0 && "No approved exam results yet"}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.subjects}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} interval={0} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} />
              <Tooltip formatter={(v) => `${v}%`} contentStyle={tooltipStyle} />
              <Bar dataKey="mean" name="Mean" fill="#f97316" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Fee payment status" sub={data.payStatus.noInvoice ? `Students by payment level · ${data.payStatus.noInvoice} not yet invoiced` : "Students by payment level"} empty={payTotal === 0 && "No invoices generated yet"}>
          <Donut data={payData} colors={["#16a34a", "#f59e0b", "#ef4444"]} />
        </ChartCard>
      </div>

      {/* collected vs arrears + attendance by class */}
      <div className="grid lg:grid-cols-2 gap-6">
        <ChartCard title="Collected vs. arrears by class" sub="KES" empty={visibleClasses.every((c) => c.billed === 0) && "No invoices generated yet"}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={visibleClasses}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} interval={0} />
              <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={compact} />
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
              <XAxis type="number" domain={[60, 100]} tick={{ fontSize: 11, fill: "#64748b" }} />
              <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 11, fill: "#64748b" }} />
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

      {/* highest arrears + recent activity */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className={`${card} lg:col-span-2 overflow-x-auto`}>
          <div className="px-5 py-4 flex items-center justify-between">
            <h3 className="font-bold text-sm">Highest arrears</h3>
            <button onClick={() => onNavigate("fees")} className="text-xs text-orange-600 font-semibold">View all</button>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-2.5">Adm</th>
                <th className="px-5 py-2.5">Student</th>
                <th className="px-5 py-2.5">Class</th>
                <th className="px-5 py-2.5">Balance</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.topArrears.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-6 text-center text-slate-400">No outstanding balances</td></tr>
              )}
              {data.topArrears.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-5 py-2.5 font-mono font-semibold">{s.admissionNumber}</td>
                  <td className="px-5 py-2.5">{s.name}</td>
                  <td className="px-5 py-2.5">{s.className}</td>
                  <td className="px-5 py-2.5 font-semibold text-red-600">{kes(s.balance)}</td>
                  <td className="px-5 py-2.5 text-right">
                    <button onClick={() => onNavigate("fees")} className="text-orange-600 font-semibold hover:underline">Open in Fees</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={`${card} p-5`}>
          <h3 className="font-bold text-sm mb-4">Recent activity</h3>
          {data.activity.length === 0 ? (
            <p className="text-xs text-slate-400">No activity yet</p>
          ) : (
            <div className="space-y-4 text-xs">
              {data.activity.slice(0, 6).map((a) => (
                <div key={a.id} className="flex gap-3">
                  <span className="w-2 h-2 mt-1.5 rounded-full bg-orange-400 flex-shrink-0" />
                  <div>
                    <p className="font-medium">{humanize(a.action)}{a.actorName ? <span className="text-slate-500 font-normal"> · {a.actorName}</span> : null}</p>
                    <span className="text-[10px] text-slate-400">{ago(a.at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* top performers / watchlist / staff */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className={`${card} p-5`}>
          <h3 className="font-bold text-sm mb-3">Top performers</h3>
          {data.topPerformers.length === 0 ? (
            <p className="text-xs text-slate-400">No approved results yet.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {data.topPerformers.map((s) => (
                <button key={s.id} onClick={() => onNavigate("students")} className="w-full flex items-center justify-between gap-2 text-left hover:bg-slate-50 rounded p-1 -m-1">
                  <span className="min-w-0"><b className="block truncate">{s.name}</b><span className="text-slate-400">{s.className}</span></span>
                  <span className="font-semibold text-emerald-600">{s.mean}% · {s.grade}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={`${card} p-5`}>
          <h3 className="font-bold text-sm mb-3">Attendance watchlist</h3>
          {data.attendanceWatch.length === 0 ? (
            <p className="text-xs text-slate-400">Not enough attendance recorded yet.</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {data.attendanceWatch.map((s) => (
                <button key={s.id} onClick={() => onNavigate("students")} className="w-full flex items-center justify-between gap-2 text-left hover:bg-slate-50 rounded p-1 -m-1">
                  <span className="min-w-0"><b className="block truncate">{s.name}</b><span className="text-slate-400">{s.className}</span></span>
                  <span className={`font-semibold ${s.attPct < data.lowAttendanceThreshold ? "text-red-600" : "text-orange-600"}`}>{s.attPct}%</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={`${card} p-5`}>
          <div className="flex justify-between mb-3">
            <h3 className="font-bold text-sm">Staff snapshot</h3>
            <button onClick={() => onNavigate("staff")} className="text-xs text-orange-600 font-semibold">Manage</button>
          </div>
          {data.staff.list.length === 0 ? (
            <p className="text-xs text-slate-400">No staff accounts yet</p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {Object.entries(data.staff.roleCounts).map(([role, n]) => (
                <div key={role} className="flex justify-between"><span className="capitalize">{role}s</span><b>{n}</b></div>
              ))}
              <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
                {data.staff.list.map((s) => (
                  <div key={s.id} className="flex justify-between gap-2">
                    <span className="truncate">{s.fullName}</span>
                    <span className={`px-2 rounded-full ${s.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                      {s.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- other tabs ----------------------------- */

// The library components were built for the Librarian dashboard; an admin
// reasonably needs the same catalog + outstanding-books views.
function LibraryTab() {
  return (
    <div className="space-y-6">
      <BookCatalog />
      <OutstandingBooks />
    </div>
  );
}

// No admin exam-management UI yet; the backend endpoints exist.
function ResultsTabPlaceholder() {
  return (
    <div className={`${card} p-5 text-sm text-slate-500`}>
      Exam creation and results-approval UI isn't built yet — the backend endpoints (
      <code className="text-xs bg-slate-100 px-1 rounded">POST /api/exams</code>,{" "}
      <code className="text-xs bg-slate-100 px-1 rounded">POST /api/exams/:id/approve</code>) are ready and waiting.
    </div>
  );
}
