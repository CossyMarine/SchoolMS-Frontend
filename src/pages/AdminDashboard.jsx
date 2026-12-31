// src/pages/AdminDashboard.jsx
import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import API from "../api/axios";
import DashboardShell from "../components/DashboardShell";
import OverviewTab from "../components/admin/overview/OverviewTab";
import StudentsPage from "../components/admin/StudentsPage";
import FeesTab from "../components/admin/FeesTab";
import StaffSection from "../components/admin/StaffSection";
import ClassesTab from "../components/admin/ClassesTab";
import SubjectsTab from "../components/admin/SubjectsTab";
import MessagesTab from "../components/admin/MessagesTab";
import AnnouncementsTab from "../components/admin/AnnouncementsTab";
import EventsTab from "../components/admin/EventsTab";
import TimetableEditor from "../components/admin/TimetableEditor";
import StaffNotices from "../components/StaffNotices";
import SettingsTab from "../components/admin/SettingsTab";
import ExamsTab from "../components/admin/exams/ExamsTab";
import ReportCardsTab from "../components/admin/reports/ReportCardsTab";
import LibraryHub from "../components/library/LibraryHub";
import SportsHub from "../components/sports/SportsHub";
import KitchenHub from "../components/Kitchen/KitchenHub";
import GateHub from "../components/Gate/GateHub";
import SecretaryAdmin from "../components/Secretary/SecretaryAdmin";
import AttendancePage from "../components/attendance/AttendancePage";

const NAV_ITEMS = [
  { key: "overview", label: "Overview", icon: "fa-chart-pie" },
  { key: "students", label: "Students", icon: "fa-user-graduate", group: "People" },
  { key: "staff", label: "Staff & Roles", icon: "fa-user-shield", group: "People" },
  { key: "classes", label: "Classes", icon: "fa-school", group: "Academics" },
  { key: "attendance", label: "Attendance", icon: "fa-user-check", group: "Academics" },
  { key: "subjects", label: "Subjects", icon: "fa-book-open", group: "Academics" },
  { key: "timetable", label: "Timetable", icon: "fa-calendar-days", group: "Academics" },
  { key: "results", label: "Exams", icon: "fa-square-poll-vertical", group: "Academics" },
  { key: "reports", label: "Report Cards", icon: "fa-file-lines", group: "Academics" },
  { key: "library", label: "Library", icon: "fa-book-bookmark", group: "Academics" },
  { key: "sports", label: "Sports", icon: "fa-futbol", group: "Academics" },
  { key: "kitchen", label: "Kitchen", icon: "fa-utensils", group: "Academics" },
  { key: "gate", label: "Gate", icon: "fa-door-open", group: "Academics" },
  { key: "secretary", label: "Secretary", icon: "fa-file-pen", group: "Communication" },
  { key: "fees", label: "Fees & Arrears", icon: "fa-wallet", group: "Finance" },
  { key: "messages", label: "Messages", icon: "fa-paper-plane", group: "Communication" },
  { key: "notices", label: "Staff Notices", icon: "fa-clipboard", group: "Communication" },
  { key: "announcements", label: "Announcements", icon: "fa-bullhorn", group: "Communication" },
  { key: "events", label: "Events", icon: "fa-calendar-check", group: "Communication" },
  { key: "settings", label: "Settings", icon: "fa-gear", group: "System" },
].sort((a, b) => {
  const order = [undefined, "People", "Academics", "Finance", "Communication", "System"];
  return order.indexOf(a.group) - order.indexOf(b.group);
});

// remembered so a reload (common on phones) returns to the same section
const savedTab = () => {
  const saved = sessionStorage.getItem("adminTab");
  return NAV_ITEMS.some((n) => n.key === saved) ? saved : "overview";
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState(savedTab);
  const [classId, setClassId] = useState("");
  const [classes, setClasses] = useState([]);
  const [studentFocus, setStudentFocus] = useState(null);
  const [feeFocus, setFeeFocus] = useState(null);

  useEffect(() => { sessionStorage.setItem("adminTab", tab); }, [tab]);

  useEffect(() => {
    API.get("/classes")
      .then((res) => setClasses(res.data.classes || []))
      .catch(() => {});
  }, []);

  const openStudent = (id) => { setStudentFocus(id); setTab("students"); };
  const openFees = (id) => { setFeeFocus(id || null); setTab("fees"); };

  return (
    <DashboardShell
      paper
      brandLabel="Admin Portal"
      navItems={NAV_ITEMS}
      activeTab={tab}
      onTabChange={setTab}
      userName={user?.fullName}
      userSubtitle="School Administrator"
    >
      {tab === "overview" && (
        <OverviewTab classes={classes} classId={classId} onClassChange={setClassId}
          onNavigate={setTab} onOpenStudent={openStudent} onOpenFees={openFees} />
      )}
      {tab === "students" && (
        <StudentsPage focusStudentId={studentFocus} onFocusHandled={() => setStudentFocus(null)} onOpenFees={openFees} />
      )}
      {tab === "fees" && <FeesTab focusStudentId={feeFocus} onFocusHandled={() => setFeeFocus(null)} />}
      {tab === "staff" && <StaffSection />}
      {tab === "classes" && <ClassesTab />}
      {tab === "attendance" && <AttendancePage />}
      {tab === "subjects" && <SubjectsTab />}
      {tab === "timetable" && <TimetableEditor />}
      {tab === "messages" && <MessagesTab />}
      {tab === "notices" && <StaffNotices />}
      {tab === "announcements" && <AnnouncementsTab />}
      {tab === "events" && <EventsTab />}
      {tab === "results" && <ExamsTab />}
      {tab === "reports" && <ReportCardsTab />}
      {tab === "library" && <LibraryHub />}
      {tab === "sports" && <SportsHub />}
      {tab === "kitchen" && <KitchenHub />}
      {tab === "gate" && <GateHub />}
      {tab === "secretary" && <SecretaryAdmin />}
      {tab === "settings" && <SettingsTab />}
    </DashboardShell>
  );
}
