// components/sports/SportsHub.jsx
import { useState } from "react";
import SportsOverview from "./SportsOverview";
import Fixtures from "./Fixtures";
import Store from "./Store";
import Issues from "./Issues";
import Fines from "./Fines";
import { Awards, Flags, Activity, Access } from "./Others";

const tab = (key, label, short, icon, View) => ({ key, label, short, icon, View });
// the sports staff portal uses these, so they stay as they were
export const SPORTS_TABS = [
  tab("fixtures", "Fixtures & Budgets", "Fixtures", "fa-futbol", Fixtures),
  tab("store", "Games Store", "Store", "fa-boxes-stacked", Store),
  tab("issues", "Issue & Return", "Issue", "fa-right-left", Issues),
  tab("fines", "Fines", "Fines", "fa-coins", Fines),
  tab("flags", "Activity Flags", "Flags", "fa-heart-pulse", Flags),
  tab("awards", "Trials & Awards", "Awards", "fa-trophy", Awards),
  tab("activity", "Activity Log", "Log", "fa-clock-rotate-left", Activity),
];

// admin view: four tabs, each holding related screens
const ADMIN = [
  { label: "Home", icon: "fa-house", views: [["home", "Home", SportsOverview]] },
  { label: "Fixtures", icon: "fa-futbol", views: [["fixtures", "Fixtures", Fixtures]] },
  { label: "Equipment", icon: "fa-boxes-stacked", views: [
    ["issues", "Issue & return", Issues], ["store", "Store", Store],
  ] },
  { label: "More", icon: "fa-bars", views: [
    ["fines", "Fines", Fines], ["awards", "Awards", Awards], ["flags", "Flags", Flags],
    ["activity", "Log", Activity], ["access", "Staff access", Access],
  ] },
];

export default function SportsHub() {
  const [active, setActive] = useState("home");
  const group = ADMIN.find((g) => g.views.some(([key]) => key === active));
  const View = group.views.find(([key]) => key === active)[2];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-brand-dark p-1.5">
        {ADMIN.map((g) => (
          <button key={g.label} onClick={() => setActive(g.views[0][0])} aria-pressed={g === group}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-h-[52px] rounded-xl text-[11px] sm:text-sm font-bold ${
              g === group ? "bg-brand-orange text-white" : "text-white/80"}`}>
            <i className={`fa-solid ${g.icon} text-base`} />
            {g.label}
          </button>
        ))}
      </div>

      {group.views.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {group.views.map(([key, label]) => (
            <button key={key} onClick={() => setActive(key)} aria-pressed={active === key}
              className={`shrink-0 min-h-[44px] rounded-full px-4 text-sm font-bold ${
                active === key ? "bg-brand-orange text-white" : "border border-slate-300 bg-white"}`}>
              {label}
            </button>
          ))}
        </div>
      )}

      <View open={setActive} />
    </div>
  );
}
