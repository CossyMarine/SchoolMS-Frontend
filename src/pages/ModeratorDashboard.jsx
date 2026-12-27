import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import DashboardShell from "../components/DashboardShell";
import StudentsPage from "../components/admin/StudentsPage";
import FeesTab from "../components/admin/FeesTab";
import MessagesTab from "../components/admin/MessagesTab";
import ModeratorAttendanceEntry from "../components/moderator/ModeratorAttendanceEntry";
import LibraryHub from "../components/library/LibraryHub";
import Fines from "../components/sports/Fines";
import WorkAsSwitcher from "../components/WorkAsSwitcher";

// Maps a permission key to the nav item + component shown when it's granted
const MODULE_MAP = [
  { key: "admissions", label: "Admissions", icon: "fa-user-graduate", component: <StudentsPage /> },
  { key: "fees", label: "Fees", icon: "fa-wallet", component: <FeesTab /> },
  { key: "fees", id: "sportsFines", label: "Sports Fines", icon: "fa-coins", component: <Fines /> },
  { key: "messaging", label: "Messages", icon: "fa-paper-plane", component: <MessagesTab /> },
  { key: "attendance", label: "Attendance", icon: "fa-user-check", component: <ModeratorAttendanceEntry /> },
  { key: "library", label: "Library", icon: "fa-book-bookmark", component: <LibraryHub /> },
];

export default function ModeratorDashboard() {
  const { user, logout } = useAuth();
  const granted = MODULE_MAP.filter((m) => user?.permissions?.[m.key])
    .map((m) => ({ ...m, key: m.id || m.key }));
  const [tab, setTab] = useState(granted[0]?.key || null);
  const active = granted.find((m) => m.key === tab);

  return (
    <DashboardShell
      brandLabel={user?.moderatorTitle || "Moderator Portal"}
      navItems={granted}
      activeTab={tab}
      onTabChange={setTab}
      userName={user?.fullName}
      userSubtitle={user?.moderatorTitle || "Moderator"}
      onLogout={logout}
      headerSlot={
        <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
          <h1 className="font-bold text-sm truncate">{active?.label}</h1>
          <WorkAsSwitcher current="moderator" />
        </div>
      }
    >
      {granted.length === 0 ? (
        <p className="text-sm text-gray-400">No modules have been enabled for your account yet — contact your administrator.</p>
      ) : (
        active?.component
      )}
    </DashboardShell>
  );
}
