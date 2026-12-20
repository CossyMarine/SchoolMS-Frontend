// src/pages/AdminDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend,
  ResponsiveContainer, CartesianGrid,
} from "recharts";
import { useAuth } from "../hooks/useAuth";
import API from "../api/axios";
import DashboardShell from "../components/DashboardShell";
import StudentsTable from "../components/admin/StudentsTable";
import FeesTab from "../components/admin/FeesTab";
import StaffTab from "../components/admin/StaffTab";
import ClassesTab from "../components/admin/ClassesTab";
import MessagesTab from "../components/admin/MessagesTab";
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
];

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState("overview");

  return (
    <DashboardShell
      brandLabel="Admin Portal"
      navItems={NAV_ITEMS}
      activeTab={tab}
      onTabChange={setTab}
      userName={user?.fullName}
      userSubtitle="School Administrator"
      onLogout={logout}
    >
      {tab === "overview" && <OverviewTab onNavigate={setTab} />}
      {tab === "students" && <StudentsTable />}
      {tab === "fees" && <FeesTab />}
      {tab === "staff" && <StaffTab />}
      {tab === "classes" && <ClassesTab />}
      {tab === "subjects" && <SubjectsTab />}
      {tab === "messages" && <MessagesTab />}
      {tab === "results" && <ResultsTabPlaceholder />}
      {tab === "library" && <LibraryTab />}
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
const classCapacity = (c) => {
  if (c.streams?.length) {
    const sum = c.streams.reduce((a, s) => a + (s.capacity || 0), 0);
    return sum > 0 ? sum : null;
  }
  return c.capacity || null;
};
const LEVEL_COLORS = { primary: "#f97316", jss: "#334155", secondary: "#fbbf24" };

const card = "bg-white rounded-xl border border-slate-200";

function Bar2({ pct, color = "bg-orange-500" }) {
  return (
    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden w-full">
      <div className={`h-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

function Kpi({ label, value, icon, hint, tone = "orange" }) {
  const tones = {
    orange: "bg-orange-50 text-orange-600",
    red: "bg-red-50 text-red-600",
    green: "bg-emerald-50 text-emerald-600",
    slate: "bg-slate-100 text-slate-600",
  };
  return (
    <div className={`${card} p-4`}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{label}</p>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${tones[tone]}`}>
          <i className={`fa-solid ${icon}`} />
        </div>
      </div>
      <h3 className="text-2xl font-bold mt-2">{value}</h3>
      {hint && <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>}
    </div>
  );
}

/* ----------------------------- overview ----------------------------- */

function OverviewTab({ onNavigate }) {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [classes, setClasses] = useState([]);
  const [fees, setFees] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([
      API.get("/students"),
      API.get("/auth/staff"),
      API.get("/classes"),
      API.get("/fees/summary-by-class"),
    ]).then(([s, st, c, f]) => {
      if (!alive) return;
      if (s.status === "fulfilled") setStudents(s.value.data.students || []);
      if (st.status === "fulfilled") setStaff(Array.isArray(st.value.data) ? st.value.data : []);
      if (c.status === "fulfilled") setClasses(c.value.data.classes || []);
      if (f.status === "fulfilled") setFees(f.value.data.summary || []);
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const totals = useMemo(() => {
    const collected = fees.reduce((a, r) => a + (r.collected || 0), 0);
    const arrears = fees.reduce((a, r) => a + (r.arrears || 0), 0);
    const billed = collected + arrears;
    return { collected, arrears, rate: billed ? Math.round((collected / billed) * 100) : 0 };
  }, [fees]);

  const activeStaff = staff.filter((s) => s.isActive !== false);

  const classRows = useMemo(() => {
    const feeByName = new Map(fees.map((f) => [f.name, f]));
    return classes.map((c) => {
      const enrolled = students.filter((s) => s.class?._id === c._id).length;
      const f = feeByName.get(c.name) || { collected: 0, arrears: 0 };
      const billed = f.collected + f.arrears;
      return {
        id: c._id,
        name: c.name,
        level: c.level,
        enrolled,
        capacity: classCapacity(c),
        collected: f.collected,
        arrears: f.arrears,
        rate: billed ? Math.round((f.collected / billed) * 100) : null,
      };
    });
  }, [classes, students, fees]);

  const levelData = useMemo(() => {
    const counts = {};
    students.forEach((s) => {
      const lvl = s.class?.level || "other";
      counts[lvl] = (counts[lvl] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name: name.toUpperCase(), key: name, value }));
  }, [students]);

  const recent = useMemo(
    () =>
      [...students]
        .sort((a, b) => new Date(b.admissionDate || 0) - new Date(a.admissionDate || 0))
        .slice(0, 6),
    [students]
  );

  const alerts = useMemo(() => {
    const out = [];
    classRows.forEach((r) => {
      if (r.capacity && r.enrolled > r.capacity)
        out.push({ icon: "fa-triangle-exclamation", text: `${r.name} is over capacity (${r.enrolled}/${r.capacity})` });
      if (r.arrears > r.collected && r.arrears > 0)
        out.push({ icon: "fa-wallet", text: `${r.name}: arrears exceed fees collected (${kes(r.arrears)})` });
      if (r.enrolled === 0) out.push({ icon: "fa-user-slash", text: `${r.name} has no students yet` });
    });
    const inactive = staff.length - activeStaff.length;
    if (inactive > 0) out.push({ icon: "fa-user-lock", text: `${inactive} staff account${inactive > 1 ? "s are" : " is"} deactivated` });
    return out;
  }, [classRows, staff, activeStaff]);

  const firstName = (user?.fullName || "").split(" ")[0];

  if (loading) {
    return <div className={`${card} p-10 text-center text-sm text-slate-400`}>Loading overview…</div>;
  }

  return (
    <div className="space-y-6">
      {/* heading + quick actions */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Admin Dashboard</h2>
          <p className="text-xs text-slate-500">
            {firstName ? `Welcome back, ${firstName}. ` : ""}Here's how the school is doing today.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button onClick={() => onNavigate("students")} className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-3 py-2 rounded-lg">
            <i className="fa-solid fa-user-plus mr-1" />Students
          </button>
          <button onClick={() => onNavigate("fees")} className="bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg">
            <i className="fa-solid fa-wallet text-orange-500 mr-1" />Fees
          </button>
          <button onClick={() => onNavigate("messages")} className="bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg">
            <i className="fa-solid fa-paper-plane text-orange-500 mr-1" />Message
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <Kpi label="Students" value={students.length} icon="fa-graduation-cap" hint="Active learners" />
        <Kpi label="Staff" value={activeStaff.length} icon="fa-chalkboard-user" hint={`${staff.length} accounts`} tone="slate" />
        <Kpi label="Classes" value={classes.length} icon="fa-school" tone="slate" />
        <Kpi label="Collected" value={compact(totals.collected)} icon="fa-coins" hint={kes(totals.collected)} tone="green" />
        <Kpi label="Arrears" value={compact(totals.arrears)} icon="fa-hourglass-half" hint={kes(totals.arrears)} tone="red" />
        <Kpi label="Collection rate" value={`${totals.rate}%`} icon="fa-percent" hint="Collected of billed" />
      </div>

      {/* fees chart + alerts */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className={`${card} p-5 lg:col-span-2`}>
          <h3 className="font-bold text-sm">Collected vs. arrears by class</h3>
          <p className="text-xs text-slate-500 mb-3">KES</p>
          <div className="h-64 w-full">
            {fees.length === 0 ? (
              <p className="text-xs text-slate-400 flex items-center justify-center h-full">No invoices generated yet</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fees}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={compact} />
                  <Tooltip
                    formatter={(v) => kes(v)}
                    contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="collected" name="Collected" fill="#f97316" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="arrears" name="Arrears" fill="#fed7aa" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className={`${card} p-5`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-sm">Needs attention</h3>
            {alerts.length > 0 && (
              <span className="text-[11px] font-semibold bg-red-50 text-red-600 px-2 py-0.5 rounded-full">{alerts.length}</span>
            )}
          </div>
          {alerts.length === 0 ? (
            <p className="text-xs text-slate-400">Nothing needs attention right now.</p>
          ) : (
            <ul className="space-y-3 text-xs max-h-64 overflow-y-auto">
              {alerts.map((a, i) => (
                <li key={i} className="flex gap-2.5">
                  <i className={`fa-solid ${a.icon} text-orange-500 mt-0.5 w-4 text-center`} />
                  <span className="text-slate-700">{a.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* class overview table */}
      <div className={`${card} overflow-x-auto`}>
        <div className="px-5 py-4">
          <h3 className="font-bold text-sm">Class overview</h3>
          <p className="text-xs text-slate-500">Enrolment and fee collection per class</p>
        </div>
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-5 py-2.5">Class</th>
              <th className="px-5 py-2.5">Level</th>
              <th className="px-5 py-2.5 w-44">Enrolment</th>
              <th className="px-5 py-2.5 w-44">Fees collected</th>
              <th className="px-5 py-2.5">Arrears</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {classRows.length === 0 && (
              <tr><td colSpan={5} className="px-5 py-6 text-center text-slate-400">No classes set up yet</td></tr>
            )}
            {classRows.map((r) => {
              const enrolPct = r.capacity ? (r.enrolled / r.capacity) * 100 : 0;
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-semibold">{r.name}</td>
                  <td className="px-5 py-3 capitalize text-slate-600">{r.level}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-between mb-1 text-[11px]">
                      <span>{r.enrolled}{r.capacity ? ` / ${r.capacity}` : ""}</span>
                      {r.capacity && <span className="text-slate-500">{Math.round(enrolPct)}%</span>}
                    </div>
                    {r.capacity ? <Bar2 pct={enrolPct} color={enrolPct > 100 ? "bg-red-500" : "bg-orange-500"} /> : <div className="h-1.5" />}
                  </td>
                  <td className="px-5 py-3">
                    {r.rate === null ? (
                      <span className="text-slate-400">No invoices</span>
                    ) : (
                      <>
                        <div className="flex justify-between mb-1 text-[11px]">
                          <span>{kes(r.collected)}</span>
                          <span className="text-slate-500">{r.rate}%</span>
                        </div>
                        <Bar2 pct={r.rate} color="bg-emerald-500" />
                      </>
                    )}
                  </td>
                  <td className={`px-5 py-3 font-semibold ${r.arrears > 0 ? "text-red-600" : "text-slate-500"}`}>{kes(r.arrears)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* level split + recent admissions + staff */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className={`${card} p-5`}>
          <h3 className="font-bold text-sm">Students by level</h3>
          <p className="text-xs text-slate-500 mb-3">Active learners</p>
          <div className="h-52">
            {levelData.length === 0 ? (
              <p className="text-xs text-slate-400 flex items-center justify-center h-full">No students yet</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={levelData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={2}>
                    {levelData.map((d) => (
                      <Cell key={d.key} fill={LEVEL_COLORS[d.key] || "#94a3b8"} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className={`${card} p-5`}>
          <div className="flex justify-between mb-3">
            <h3 className="font-bold text-sm">Recent admissions</h3>
            <button onClick={() => onNavigate("students")} className="text-xs text-orange-600 font-semibold">View all</button>
          </div>
          {recent.length === 0 ? (
            <p className="text-xs text-slate-400">No students yet</p>
          ) : (
            <ul className="space-y-3 text-xs">
              {recent.map((s) => (
                <li key={s._id} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-600 font-bold flex items-center justify-center text-[11px]">
                    {(s.firstName?.[0] || "") + (s.lastName?.[0] || "")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{s.firstName} {s.lastName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{s.admissionNumber} · {s.class?.name}{s.stream ? ` ${s.stream}` : ""}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={`${card} p-5`}>
          <div className="flex justify-between mb-3">
            <h3 className="font-bold text-sm">Staff snapshot</h3>
            <button onClick={() => onNavigate("staff")} className="text-xs text-orange-600 font-semibold">Manage</button>
          </div>
          {staff.length === 0 ? (
            <p className="text-xs text-slate-400">No staff accounts yet</p>
          ) : (
            <ul className="space-y-3 text-xs">
              {staff.slice(0, 6).map((s) => (
                <li key={s._id} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center text-[11px]">
                    {(s.fullName || "?").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{s.fullName}</p>
                    <p className="text-[11px] text-slate-500 truncate capitalize">
                      {s.role === "moderator" && s.moderatorTitle ? s.moderatorTitle : s.role}
                    </p>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    s.isActive !== false ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"
                  }`}>
                    {s.isActive !== false ? "Active" : "Inactive"}
                  </span>
                </li>
              ))}
            </ul>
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
