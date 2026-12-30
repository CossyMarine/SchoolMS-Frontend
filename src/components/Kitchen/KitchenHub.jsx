// components/Kitchen/KitchenHub.jsx
import { useState } from "react";
import Today from "./Today";
import Receive from "./Receive";
import Store from "./Store";
import Menu from "./Menu";
import Supplies from "./Supplies";
import MealSettings from "./MealSettings";
import StaffMeals from "./StaffMeals";
import Reports from "./Reports";

// a tab that holds a few related screens behind big switch buttons
function Sections({ items }) {
  const [active, setActive] = useState(items[0][0]);
  const View = items.find(([label]) => label === active)[1];
  return (
    <div className="space-y-4">
      <div className="flex gap-2 rounded-2xl bg-orange-100 p-1.5">
        {items.map(([label]) => (
          <button key={label} onClick={() => setActive(label)} aria-pressed={active === label}
            className={`flex-1 min-h-[44px] rounded-xl px-2 text-sm font-bold ${
              active === label ? "bg-brand-orange text-white" : "text-brand-dark"}`}>
            {label}
          </button>
        ))}
      </div>
      <View />
    </div>
  );
}

const StoreTab = () => <Sections items={[["Stock", Store], ["Receive delivery", Receive]]} />;
const PlanTab = () => (
  <Sections items={[["Menu", Menu], ["Supplies", Supplies], ["Meals", MealSettings], ["Staff meals", StaffMeals]]} />
);

const tab = (key, label, short, icon, View) => ({ key, label, short, icon, View });
export const KITCHEN_TABS = [
  tab("today", "Today", "Today", "fa-house", Today),
  tab("store", "Food Store", "Store", "fa-boxes-stacked", StoreTab),
  tab("plan", "Plan", "Plan", "fa-calendar-days", PlanTab),
  tab("reports", "Reports", "Reports", "fa-chart-column", Reports),
];

// admin view inside the Admin dashboard
export default function KitchenHub() {
  const [active, setActive] = useState("today");
  const { View } = KITCHEN_TABS.find((t) => t.key === active);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-brand-dark p-1.5">
        {KITCHEN_TABS.map((t) => (
          <button key={t.key} onClick={() => setActive(t.key)} aria-pressed={active === t.key}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-h-[52px] rounded-xl text-xs sm:text-sm font-bold ${
              active === t.key ? "bg-brand-orange text-white" : "text-white/80"}`}>
            <i className={`fa-solid ${t.icon} text-base`} />
            {t.short}
          </button>
        ))}
      </div>
      <View />
    </div>
  );
}
