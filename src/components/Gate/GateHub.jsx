import { useState } from "react";
import GateProvider from "./GateProvider";
import GateScreen from "./GateScreen";
import { Records, Students, Visitors } from "./GateLists";
import { Audit, More } from "./GateAdmin";

const tab = (key, label, icon, View, adminOnly = false) => ({ key, label, short: label, icon, View, adminOnly });

export const GATE_TABS = [
  tab("gate", "Gate", "fa-door-open", GateScreen),
  tab("visitors", "Visitors", "fa-user", Visitors),
  tab("students", "Students", "fa-user-graduate", Students),
  tab("records", "Records", "fa-clipboard-list", Records),
  tab("audit", "Audit", "fa-shield-halved", Audit, true),
  tab("more", "More", "fa-bars", More),
];

// admin view inside the Admin dashboard
export default function GateHub() {
  const [active, setActive] = useState("gate");
  const { View } = GATE_TABS.find((t) => t.key === active);
  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto">
        {GATE_TABS.map((t) => (
          <button key={t.key} onClick={() => setActive(t.key)}
            className={`shrink-0 px-3 py-2 rounded-lg text-xs font-semibold border ${
              active === t.key ? "bg-brand-orange-light border-brand-orange" : "border-slate-200 bg-white"}`}>
            {t.label}
          </button>
        ))}
      </div>
      <GateProvider><View go={setActive} /></GateProvider>
    </div>
  );
}
