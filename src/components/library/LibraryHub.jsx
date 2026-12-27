import { useState } from "react";
import BookCatalog from "./BookCatalog";
import IssueReturn from "./IssueReturn";
import OutstandingBooks from "./OutstandingBooks";
import Charges from "./Charges";
import Expenses from "./Expenses";
import ActivityLog from "./ActivityLog";
import Tools from "./Tools";
import Reports from "./Reports";
import ImportBooks from "./ImportBooks";

const tab = (key, label, short, icon, View) => ({ key, label, short, icon, View });
export const LIBRARY_TABS = [
  tab("catalog", "Book Catalogue", "Books", "fa-book", BookCatalog),
  tab("issue", "Issue Books", "Issue", "fa-right-left", IssueReturn),
  tab("outstanding", "On Loan", "Loans", "fa-triangle-exclamation", OutstandingBooks),
  tab("charges", "Charges", "Charges", "fa-coins", Charges),
  tab("expenses", "Expenses", "Expenses", "fa-receipt", Expenses),
  tab("activity", "Activity Log", "Log", "fa-clock-rotate-left", ActivityLog),
  tab("tools", "Stocktake", "Count", "fa-barcode", Tools),
  tab("reports", "Reports", "Reports", "fa-chart-column", Reports),
  tab("import", "Import", "Import", "fa-file-excel", ImportBooks),
];

export default function LibraryHub() {
  const [active, setActive] = useState("catalog");
  const { View } = LIBRARY_TABS.find((t) => t.key === active);
  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto">
        {LIBRARY_TABS.map((t) => (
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
