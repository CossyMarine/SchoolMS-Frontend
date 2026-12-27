import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import DashboardShell from "../components/DashboardShell";
import BottomNav from "../components/BottomNav";
import WorkAsSwitcher from "../components/WorkAsSwitcher";
import { LIBRARY_TABS } from "../components/library/LibraryHub";

export default function LibrarianDashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState("catalog");
  const active = LIBRARY_TABS.find((t) => t.key === tab);
  const { View } = active;

  return (
    <DashboardShell brandLabel="Librarian Portal" navItems={LIBRARY_TABS} activeTab={tab}
      onTabChange={setTab} userName={user?.fullName} userSubtitle="Librarian" onLogout={logout}
      headerSlot={
        <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
          <h1 className="font-bold text-sm truncate">{active.label}</h1>
          <WorkAsSwitcher current="librarian" />
        </div>
      }>
      <div className="pb-16 md:pb-0"><View /></div>
      <BottomNav items={LIBRARY_TABS.slice(0, 4)} activeTab={tab} onChange={setTab} />
    </DashboardShell>
  );
}
