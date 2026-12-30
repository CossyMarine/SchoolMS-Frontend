// components/admin/StaffSection.jsx — login accounts and support staff
import { useState } from "react";
import StaffTab from "./StaffTab";
import SupportStaff from "./SupportStaff";

const VIEWS = [["users", "System users"], ["support", "Support staff"]];

export default function StaffSection() {
  const [view, setView] = useState("users");
  return (
    <div className="space-y-4">
      <div className="flex gap-2 rounded-2xl bg-orange-100 p-1.5">
        {VIEWS.map(([key, label]) => (
          <button key={key} onClick={() => setView(key)} aria-pressed={view === key}
            className={`min-h-[44px] flex-1 rounded-xl text-sm font-bold ${view === key ? "bg-orange-600 text-white" : ""}`}>
            {label}
          </button>
        ))}
      </div>
      {view === "users" ? <StaffTab /> : <SupportStaff />}
    </div>
  );
}
