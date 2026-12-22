import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import API from "../api/axios";
import DashboardShell from "../components/DashboardShell";
import StudentOverview from "../components/portal/StudentOverview";
import FeeStatement from "../components/portal/FeeStatement";
import ReportCard from "../components/portal/ReportCard";
import BorrowedBooks from "../components/portal/BorrowedBooks";
import NoticesPanel from "../components/portal/NoticesPanel";
import Timetable from "../components/Timetable";

const NAV_ITEMS = [
  { key: "overview", label: "Dashboard", icon: "fa-chart-pie" },
  { key: "fees", label: "Fee Statement", icon: "fa-wallet" },
  { key: "results", label: "Results & Report Cards", icon: "fa-square-poll-vertical" },
  { key: "timetable", label: "Timetable", icon: "fa-calendar-days" },
  { key: "library", label: "Borrowed Books", icon: "fa-book-bookmark" },
  { key: "notices", label: "School Notices", icon: "fa-bell" },
];

export default function StudentParentPortal() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState("overview");
  const [children, setChildren] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [loading, setLoading] = useState(true);
  const isParent = user?.role === "parent";

  useEffect(() => {
    API.get("/students/me")
      .then((res) => {
        setChildren(res.data.students);
        setActiveId(res.data.students[0]?._id || null);
      })
      .catch(() => setChildren([]))
      .finally(() => setLoading(false));
  }, []);

  const child = children.find((c) => c._id === activeId);

  return (
    <DashboardShell
      brandLabel={isParent ? "Parent Portal" : "Student Portal"}
      navItems={NAV_ITEMS}
      activeTab={tab}
      onTabChange={setTab}
      userName={user?.fullName}
      userSubtitle={isParent ? "Parent/Guardian" : "Student"}
      onLogout={logout}
    >
      {loading ? (
        <p className="text-sm text-slate-400">Loading…</p>
      ) : !child ? (
        <p className="text-sm text-slate-400">No student record is linked to this account yet.</p>
      ) : (
        <>
          {children.length > 1 && (
            <select
              value={activeId}
              onChange={(e) => setActiveId(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white print:hidden"
            >
              {children.map((c) => (
                <option key={c._id} value={c._id}>{c.firstName} {c.lastName} · {c.class?.name}</option>
              ))}
            </select>
          )}

          <div className="bg-orange-500 text-white rounded-2xl p-5">
            <h2 className="text-2xl font-bold">{child.firstName} {child.lastName}</h2>
            <p className="text-xs text-orange-50 mt-1">
              {child.admissionNumber} · {child.class?.name} {child.stream}
            </p>
          </div>

          <div key={child._id} className="space-y-6">
            {tab === "overview" && <StudentOverview studentId={child._id} />}
            {tab === "fees" && <FeeStatement studentId={child._id} />}
            {tab === "results" && <ReportCard studentId={child._id} classId={child.class?._id} />}
            {tab === "timetable" && <Timetable url={`/timetable/student/${child._id}`} />}
            {tab === "library" && <BorrowedBooks studentId={child._id} />}
            {tab === "notices" && <NoticesPanel />}
          </div>
        </>
      )}
    </DashboardShell>
  );
}
