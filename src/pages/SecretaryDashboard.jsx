import { useCallback, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import DashboardShell from "../components/DashboardShell";
import BottomNav from "../components/BottomNav";
import WorkAsSwitcher from "../components/WorkAsSwitcher";
import DeskProvider from "../components/Secretary/DeskProvider";
import Today from "../components/Secretary/Today";
import Records from "../components/Secretary/Records";
import More from "../components/Secretary/More";
import Studio from "../components/Studio/Studio";

const TABS = [
  { key: "today", label: "Today", short: "Today", icon: "fa-house" },
  { key: "studio", label: "Document studio", short: "Studio", icon: "fa-file-pen" },
  { key: "records", label: "Office records", short: "Records", icon: "fa-clipboard-list" },
  { key: "more", label: "More", short: "More", icon: "fa-bars" },
];

export default function SecretaryDashboard() {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState("today");
  const [kind, setKind] = useState("enquiry");
  const [startNew, setStartNew] = useState(false);
  const started = useCallback(() => setStartNew(false), []);
  const openRecords = (k, create = false) => { setKind(k); setStartNew(create); setTab("records"); };

  return (
    <DashboardShell brandLabel="Secretary Portal" navItems={TABS} activeTab={tab}
      onTabChange={setTab} userName={user?.fullName} userSubtitle="Secretary" onLogout={logout}
      headerSlot={
        <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
          <h1 className="font-bold text-sm truncate">{TABS.find((t) => t.key === tab).label}</h1>
          <WorkAsSwitcher current="secretary" />
        </div>
      }>
      <DeskProvider>
        <div className="pb-16 md:pb-0">
          {tab === "today" && <Today openRecords={openRecords} openStudio={() => setTab("studio")} />}
          {tab === "studio" && <Studio area="desk" />}
          {tab === "records" && <Records kind={kind} setKind={setKind} startNew={startNew} onStarted={started} />}
          {tab === "more" && <More />}
        </div>
      </DeskProvider>
      <BottomNav items={TABS} activeTab={tab} onChange={setTab} />
    </DashboardShell>
  );
}
