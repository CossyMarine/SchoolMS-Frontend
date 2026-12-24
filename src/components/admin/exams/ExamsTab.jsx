import { useState } from "react";
import ExamBoard from "./ExamBoard";
import NewExam from "./NewExam";
import MarksEntry from "./MarksEntry";
import Broadsheet from "./Broadsheet";
import ExamSetup from "./ExamSetup";
import ResultRules from "./ResultRules";
import Rubrics from "./Rubrics";
import Submissions from "../Submissions";
import PaperAnalysis from "./PaperAnalysis";
import Analytics from "./Analytics";
import ReportSettings from "./ReportSettings";
import { Chip } from "./examKit";

const VIEWS = [
  ["exams", "Exams"], ["new", "+ Create exam"], ["setup", "Marking rules"], ["rubrics", "Rubrics"],
  ["rules", "Result rules"], ["marks", "Marks entry"], ["submissions", "Submissions"], ["board", "Broadsheet"],
  ["analysis", "Paper analysis"], ["analytics", "Analytics"], ["reports", "Report settings"],
];
const SCREENS = {
  setup: ExamSetup, rubrics: Rubrics, rules: ResultRules, marks: MarksEntry, submissions: Submissions,
  board: Broadsheet, analysis: PaperAnalysis, analytics: Analytics, reports: ReportSettings,
};

export default function ExamsTab() {
  const [view, setView] = useState("exams");
  const View = SCREENS[view];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 print:hidden">
        {VIEWS.map(([key, label]) => <Chip key={key} on={view === key} onClick={() => setView(key)}>{label}</Chip>)}
      </div>
      {view === "exams" && <ExamBoard onCreate={() => setView("new")} />}
      {view === "new" && <NewExam onDone={() => setView("exams")} />}
      {View && <View />}
    </div>
  );
}
