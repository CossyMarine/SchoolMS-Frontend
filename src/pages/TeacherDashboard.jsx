import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import API from "../api/axios";
import DashboardShell from "../components/DashboardShell";
import BottomNav from "../components/BottomNav";
import WorkAsSwitcher from "../components/WorkAsSwitcher";
import TeacherBanner from "../components/teacher/TeacherBanner";
import SubjectDashboard from "../components/teacher/SubjectDashboard";
import ClassDashboard from "../components/teacher/ClassDashboard";
import ClassTrends from "../components/teacher/ClassTrends";
import ClassRoster from "../components/teacher/ClassRoster";
import TeacherTimetable from "../components/teacher/TeacherTimetable";
import ResultEntry from "../components/teacher/ResultEntry";
import AttendanceEntry from "../components/teacher/AttendanceEntry";
import MyClass from "../components/teacher/MyClass";
import FeeArrears from "../components/teacher/FeeArrears";
import StaffNotices from "../components/StaffNotices";
import NoticesPanel from "../components/portal/NoticesPanel";

const item = (key, label, short, icon) => ({ key, label, short, icon });
const NOTICES = item("notices", "Notices", "Notices", "fa-bell");

const NAV = {
  subject: [
    item("overview", "Dashboard", "Home", "fa-chart-pie"),
    item("classes", "My Classes", "Classes", "fa-people-group"),
    item("marks", "Marks Entry", "Marks", "fa-pen-to-square"),
    item("timetable", "Timetable", "Timetable", "fa-calendar-days"),
    NOTICES,
  ],
  class: [
    item("overview", "Class Dashboard", "Home", "fa-chart-pie"),
    item("students", "My Students", "Students", "fa-user-graduate"),
    item("attendance", "Attendance", "Register", "fa-calendar-check"),
    item("remarks", "Results & Remarks", "Results", "fa-square-poll-vertical"),
    item("fees", "Fee Arrears", "Fees", "fa-wallet"),
    NOTICES,
  ],
};

export default function TeacherDashboard() {
  const { user, logout } = useAuth();
  const [mode, setMode] = useState("subject");
  const [tab, setTab] = useState("overview");
  const [assignments, setAssignments] = useState([]);
  const [classTeacherOf, setClassTeacherOf] = useState(null);
  const [picked, setPicked] = useState(0);

  useEffect(() => {
    API.get("/exams/my-assignments").then((res) => {
      setAssignments(res.data.assignments);
      setClassTeacherOf(res.data.classTeacherOf);
    });
  }, []);

  const switchMode = (next) => {
    setMode(next);
    setTab("overview");
  };

  const open = (nextTab, i) => {
    setPicked(i);
    setTab(nextTab);
  };

  const openClass = (classId, subjectId) => {
    const i = assignments.findIndex((a) => a.class?._id === classId && a.subject?._id === subjectId);
    if (i >= 0) open("classes", i);
  };

  const header = (
    <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
      <h1 className="font-bold text-sm truncate">{NAV[mode].find((n) => n.key === tab)?.label}</h1>
      <WorkAsSwitcher current="teacher" />
      {classTeacherOf?.class && (
        <div className="flex bg-slate-100 rounded-lg p-1 text-xs font-semibold">
          {["subject", "class"].map((m) => (
            <button key={m} onClick={() => switchMode(m)}
              className={`px-3 py-1.5 rounded-md capitalize ${mode === m ? "bg-white text-orange-600 shadow-sm" : "text-slate-500"}`}>
              {m}<span className="hidden sm:inline"> teacher</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <DashboardShell
      brandLabel="Teacher Portal"
      navItems={NAV[mode]}
      activeTab={tab}
      onTabChange={setTab}
      userName={user?.fullName}
      userSubtitle={mode === "class" ? "Class Teacher" : "Subject Teacher"}
      onLogout={logout}
      headerSlot={header}
    >
      <div className="space-y-6 pb-16 md:pb-0">
        <TeacherBanner mode={mode} name={user?.fullName} assignments={assignments} classTeacherOf={classTeacherOf} />
        {tab === "overview" && mode === "subject" && (
          <SubjectDashboard assignments={assignments} onOpenMarks={(i) => open("marks", i)} />
        )}
        {tab === "overview" && mode === "class" && (
          <>
            <ClassDashboard />
            <ClassTrends />
          </>
        )}
        {tab === "classes" && <ClassRoster assignments={assignments} classTeacherOf={classTeacherOf} initialIndex={picked} />}
        {tab === "marks" && <ResultEntry assignments={assignments} initialIndex={picked} />}
        {tab === "timetable" && <TeacherTimetable onOpenClass={openClass} />}
        {tab === "attendance" && <AttendanceEntry classTeacherOf={classTeacherOf} />}
        {(tab === "students" || tab === "remarks") && <MyClass key={tab} view={tab} />}
        {tab === "fees" && <FeeArrears />}
        {tab === "notices" && (
          <>
            <StaffNotices />
            <NoticesPanel />
          </>
        )}
      </div>
      <BottomNav items={NAV[mode]} activeTab={tab} onChange={setTab} />
    </DashboardShell>
  );
}
