import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import API from "../api/axios";
import DashboardShell from "../components/DashboardShell";
import SubjectDashboard from "../components/teacher/SubjectDashboard";
import ClassDashboard from "../components/teacher/ClassDashboard";
import ResultEntry from "../components/teacher/ResultEntry";
import AttendanceEntry from "../components/teacher/AttendanceEntry";
import MyClass from "../components/teacher/MyClass";
import FeeArrears from "../components/teacher/FeeArrears";
import StaffNotices from "../components/StaffNotices";
import NoticesPanel from "../components/portal/NoticesPanel";
import Timetable from "../components/Timetable";

const NOTICES = { key: "notices", label: "Notices", icon: "fa-bell" };

const NAV = {
  subject: [
    { key: "overview", label: "Dashboard", icon: "fa-chart-pie" },
    { key: "marks", label: "Marks Entry", icon: "fa-pen-to-square" },
    { key: "timetable", label: "Timetable", icon: "fa-calendar-days" },
    NOTICES,
  ],
  class: [
    { key: "overview", label: "Class Dashboard", icon: "fa-chart-pie" },
    { key: "students", label: "My Students", icon: "fa-user-graduate" },
    { key: "attendance", label: "Attendance", icon: "fa-calendar-check" },
    { key: "remarks", label: "Results & Remarks", icon: "fa-square-poll-vertical" },
    { key: "fees", label: "Fee Arrears", icon: "fa-wallet" },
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

  const openMarks = (i) => {
    setPicked(i);
    setTab("marks");
  };

  const header = (
    <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
      <h1 className="font-bold text-sm truncate">{NAV[mode].find((n) => n.key === tab)?.label}</h1>
      {classTeacherOf?.class && (
        <div className="flex bg-slate-100 rounded-lg p-1 text-xs font-semibold">
          {["subject", "class"].map((m) => (
            <button
              key={m}
              onClick={() => switchMode(m)}
              className={`px-3 py-1.5 rounded-md capitalize ${mode === m ? "bg-white text-orange-600 shadow-sm" : "text-slate-500"}`}
            >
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
      {tab === "overview" && mode === "subject" && (
        <SubjectDashboard assignments={assignments} onOpenMarks={openMarks} />
      )}
      {tab === "overview" && mode === "class" && <ClassDashboard />}
      {tab === "marks" && <ResultEntry assignments={assignments} initialIndex={picked} />}
      {tab === "timetable" && <Timetable url="/timetable/mine" forTeacher />}
      {tab === "attendance" && <AttendanceEntry classTeacherOf={classTeacherOf} />}
      {(tab === "students" || tab === "remarks") && <MyClass key={tab} view={tab} />}
      {tab === "fees" && <FeeArrears />}
      {tab === "notices" && (
        <>
          <StaffNotices />
          <NoticesPanel />
        </>
      )}
    </DashboardShell>
  );
}
