import { useState } from "react";
import Fixtures from "./Fixtures";
import Store from "./Store";
import Issues from "./Issues";
import Fines from "./Fines";
import { Awards, Flags, Activity, Access } from "./Others";

const tab = (key, label, short, icon, View) => ({ key, label, short, icon, View });
export const SPORTS_TABS = [
  tab("fixtures", "Fixtures & Budgets", "Fixtures", "fa-futbol", Fixtures),
  tab("store", "Games Store", "Store", "fa-boxes-stacked", Store),
  tab("issues", "Issue & Return", "Issue", "fa-right-left", Issues),
  tab("fines", "Fines", "Fines", "fa-coins", Fines),
  tab("flags", "Activity Flags", "Flags", "fa-heart-pulse", Flags),
  tab("awards", "Trials & Awards", "Awards", "fa-trophy", Awards),
  tab("activity", "Activity Log", "Log", "fa-clock-rotate-left", Activity),
];

// admin view inside the Admin dashboard
export default function SportsHub() {
  const tabs = [...SPORTS_TABS, tab("access", "Staff Access", "Access", "fa-user-lock", Access)];
  const [active, setActive] = useState("fixtures");
  const { View } = tabs.find((t) => t.key === active);
  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setActive(t.key)}
            className={`shrink-0 px-3 py-2 rounded-lg text-xs font-semibold border ${
              active === t.key ? "bg-orange-50 border-orange-500" : "border-slate-200 bg-white"}`}>
            {t.label}
          </button>
        ))}
      </div>
      <View />
    </div>
  );
}
