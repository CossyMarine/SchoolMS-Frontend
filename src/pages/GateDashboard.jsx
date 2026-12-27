import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import DashboardShell from "../components/DashboardShell";
import BottomNav from "../components/BottomNav";
import WorkAsSwitcher from "../components/WorkAsSwitcher";
import GateProvider from "../components/Gate/GateProvider";
import { GATE_TABS } from "../components/Gate/GateHub";

export default function GateDashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState("gate");
  const items = GATE_TABS.filter((t) => !t.adminOnly || user?.role === "admin");
  const active = items.find((t) => t.key === tab) || items[0];
  const { View } = active;

  return (
    <DashboardShell brandLabel="Gate Portal" navItems={items} activeTab={tab}
      onTabChange={setTab} userName={user?.fullName} userSubtitle="Gate" onLogout={logout}
      headerSlot={
        <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
          <h1 className="font-bold text-sm truncate">{active.label}</h1>
          <WorkAsSwitcher current="gate" />
        </div>
      }>
      <GateProvider>
        <div className="pb-16 md:pb-0"><View go={setTab} /></div>
      </GateProvider>
      <BottomNav items={items} activeTab={tab} onChange={setTab} />
    </DashboardShell>
  );
}
