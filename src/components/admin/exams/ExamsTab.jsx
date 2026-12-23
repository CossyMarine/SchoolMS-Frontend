import { useState } from "react";
import ExamsList from "./ExamsList";
import MarksEntry from "./MarksEntry";
import Broadsheet from "./Broadsheet";
import ExamSetup from "./ExamSetup";
import ExamPapers from "./ExamPapers";
import PaperAnalysis from "./PaperAnalysis";

const VIEWS = [
  ["exams", "Exams", ExamsList],
  ["setup", "Exam setup", ExamSetup],
  ["papers", "Exam papers", ExamPapers],
  ["marks", "Marks entry", MarksEntry],
  ["board", "Broadsheet", Broadsheet],
  ["analysis", "Paper analysis", PaperAnalysis],
];

export default function ExamsTab() {
  const [view, setView] = useState("exams");
  const View = VIEWS.find(([key]) => key === view)[2];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 print:hidden">
        {VIEWS.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={`text-xs font-semibold px-3 py-2 rounded-lg border ${
              view === key ? "bg-orange-500 border-orange-500 text-white" : "bg-white border-slate-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <View />
    </div>
  );
}
