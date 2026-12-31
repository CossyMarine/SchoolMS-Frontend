// components/admin/exams/ExamsTab.jsx — four tabs instead of eleven buttons
import { useState } from "react";
import ExamBoard from "./ExamBoard";
import NewExam from "./NewExam";
import MarksEntry from "./MarksEntry";
import Broadsheet from "./Broadsheet";
import ExamSetup from "./ExamSetup";
import ExamPapers from "./ExamPapers";
import ResultRules from "./ResultRules";
import Rubrics from "./Rubrics";
import Submissions from "./Submissions";
import PaperAnalysis from "./PaperAnalysis";
import Analytics from "./Analytics";
import ReportSettings from "./ReportSettings";
import { Chip } from "./examKit";

const TABS = [
  { key: "exams", label: "Exams", icon: "fa-file-lines", views: [] },
  { key: "marks", label: "Marks", icon: "fa-pen", views: [
    ["Marks entry", MarksEntry], ["Submissions", Submissions], ["Broadsheet", Broadsheet],
  ] },
  { key: "results", label: "Results", icon: "fa-chart-column", views: [
    ["Paper analysis", PaperAnalysis], ["Analytics", Analytics], ["Report settings", ReportSettings],
  ] },
  { key: "setup", label: "Setup", icon: "fa-sliders", views: [["Marking rules", ExamSetup], ["Link papers", ExamPapers], ["Result rules", ResultRules], ["Rubrics", Rubrics]] },
];

export default function ExamsTab() {
  const [tab, setTab] = useState("exams");
  const [view, setView] = useState("");
  const [creating, setCreating] = useState(false);
  const { views } = TABS.find((t) => t.key === tab);
  const View = views.find(([label]) => label === view)?.[1];

  const openTab = (t) => { setTab(t.key); setView(t.views[0]?.[0] || ""); setCreating(false); };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <h2 className="text-2xl font-extrabold text-brand-dark">Exams</h2>
        <button onClick={() => { setTab("exams"); setCreating(true); }}
          className="min-h-[48px] rounded-xl bg-[#D9430F] px-4 text-sm font-bold text-white">
          <i className="fa-solid fa-plus mr-2" />New exam
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-brand-dark p-1.5 print:hidden">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => openTab(t)} aria-pressed={tab === t.key}
            className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-h-[52px] rounded-xl text-xs sm:text-sm font-bold ${
              tab === t.key ? "bg-brand-orange text-white" : "text-white/80"}`}>
            <i className={`fa-solid ${t.icon} text-base`} />
            {t.label}
          </button>
        ))}
      </div>

      {views.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 print:hidden">
          {views.map(([label]) => (
            <span key={label} className="shrink-0">
              <Chip on={view === label} onClick={() => setView(label)}>{label}</Chip>
            </span>
          ))}
        </div>
      )}

      {tab === "exams" && !creating && <ExamBoard onCreate={() => setCreating(true)} />}
      {tab === "exams" && creating && <NewExam onDone={() => setCreating(false)} />}
      {View && <View />}
    </div>
  );
}
