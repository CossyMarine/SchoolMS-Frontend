import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import API from "../api/axios";
import DashboardShell from "../components/DashboardShell";
import StudentBanner from "../components/portal/StudentBanner";
import StudentOverview from "../components/portal/StudentOverview";
import LibraryAlert from "../components/portal/LibraryAlert";
import FeeStatement from "../components/portal/FeeStatement";
import PayInstructions from "../components/portal/PayInstructions";
import ReportCard from "../components/portal/ReportCard";
import BorrowedBooks from "../components/portal/BorrowedBooks";
import NoticesPanel from "../components/portal/NoticesPanel";
import Timetable from "../components/Timetable";

const NAV_ITEMS = [
  { key: "overview", label: "Dashboard", short: "Home", icon: "fa-chart-pie" },
  { key: "fees", label: "Fee Statement", short: "Fees", icon: "fa-wallet" },
  { key: "results", label: "Results & Report Cards", short: "Results", icon: "fa-square-poll-vertical" },
  { key: "timetable", label: "Timetable", short: "Timetable", icon: "fa-calendar-days" },
  { key: "library", label: "Borrowed Books", short: "Books", icon: "fa-book-bookmark" },
  { key: "notices", label: "School Notices", short: "Notices", icon: "fa-bell" },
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
        <div className="space-y-6 pb-16 md:pb-0">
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

          <StudentBanner student={child} />

          <div key={child._id} className="space-y-6">
            {tab === "overview" && <LibraryAlert key={child._id} studentId={child._id} onOpen={() => setTab("library")} />}
            {tab === "overview" && <StudentOverview studentId={child._id} />}
            {tab === "fees" && (
              <>
                <FeeStatement studentId={child._id} />
                <PayInstructions admissionNumber={child.admissionNumber} />
              </>
            )}
            {tab === "results" && <ReportCard studentId={child._id} classId={child.class?._id} />}
            {tab === "timetable" && <Timetable url={`/timetable/student/${child._id}`} />}
            {tab === "library" && <BorrowedBooks studentId={child._id} />}
            {tab === "notices" && <NoticesPanel />}
          </div>
        </div>
      )}

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 grid grid-cols-6 print:hidden">
        {NAV_ITEMS.map((n) => (
          <button
            key={n.key}
            onClick={() => setTab(n.key)}
            className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${tab === n.key ? "text-orange-600" : "text-slate-500"}`}
          >
            <i className={`fa-solid ${n.icon} text-base`} />
            {n.short}
          </button>
        ))}
      </nav>
    </DashboardShell>
  );
}
