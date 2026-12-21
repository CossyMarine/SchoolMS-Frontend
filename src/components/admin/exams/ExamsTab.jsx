// src/components/admin/exams/ExamsTab.jsx
import { useState } from "react";
import ExamsList from "./ExamsList";
import MarksEntry from "./MarksEntry";

const VIEWS = [["exams", "Exams"], ["marks", "Marks entry"]];

export default function ExamsTab() {
  const [view, setView] = useState("exams");

  return (
    <div className="space-y-4">
      <div className="flex gap-2 print:hidden">
        {VIEWS.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={`text-xs font-semibold px-3 py-2 rounded-lg border ${
              view === key ? "bg-orange-500 border-orange-500 text-white" : "bg-white border-slate-300 hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {view === "exams" ? <ExamsList /> : <MarksEntry />}
    </div>
  );
}
