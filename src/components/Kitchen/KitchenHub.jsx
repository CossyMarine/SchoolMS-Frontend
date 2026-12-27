import { useState } from "react";
import Today from "./Today";
import Issue from "./Issue";
import Receive from "./Receive";
import Store from "./Store";
import Menu from "./Menu";
import Supplies from "./Supplies";
import MealSettings from "./MealSettings";
import Reports from "./Reports";

const tab = (key, label, short, icon, View) => ({ key, label, short, icon, View });
export const KITCHEN_TABS = [
  tab("today", "Today", "Today", "fa-house", Today),
  tab("issue", "Issue Food", "Issue", "fa-bowl-food", Issue),
  tab("receive", "Receive Delivery", "Receive", "fa-truck-ramp-box", Receive),
  tab("store", "Food Store", "Store", "fa-boxes-stacked", Store),
  tab("menu", "Menu", "Menu", "fa-calendar-days", Menu),
  tab("supplies", "Regular Supplies", "Supplies", "fa-cow", Supplies),
  tab("meals", "Meals", "Meals", "fa-clock", MealSettings),
  tab("reports", "Reports", "Reports", "fa-chart-column", Reports),
];

// admin view inside the Admin dashboard
export default function KitchenHub() {
  const [active, setActive] = useState("today");
  const { View } = KITCHEN_TABS.find((t) => t.key === active);
  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto">
        {KITCHEN_TABS.map((t) => (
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
