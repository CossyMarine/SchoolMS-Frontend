import { useState } from "react";
import * as XLSX from "xlsx";
import API from "../../api/axios";
import { oops } from "./kit";

const COLS = ["title", "author", "isbn", "category", "subject", "publisher", "edition", "bookNumber",
  "purchasePrice", "replacementCost", "copies", "source", "classes"];

export default function ImportBooks() {
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState(false);

  const template = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([COLS]), "Books");
    XLSX.writeFile(wb, "library-import.xlsx");
  };

  const run = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true); setLog([]);
    try {
      const wb = XLSX.read(await file.arrayBuffer());
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
      const { data } = await API.get("/classes");
      for (const [n, { copies, source, classes, ...row }] of rows.entries()) {
        try {
          const names = String(classes || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
          const all = names[0] === "all";
          const ids = all ? [] : data.classes.filter((c) => names.includes(c.name.toLowerCase())).map((c) => c._id);
          if (!all && ids.length !== names.length) throw new Error("Unknown class name");
          const qty = Number(copies || 0);
          if (!Number.isInteger(qty) || qty < 0 || qty > 2000) throw new Error("Invalid copies");
          await API.post("/library/books", { ...row, title: String(row.title || ""), classes: ids,
            gradeScope: all ? "all" : "none",
            ...(qty && { stock: { source: source || "existing", packs: [{ name: "Single", qty }] } }) });
          setLog((l) => [...l, `Row ${n + 2}: added ${row.title}`]);
        } catch (err) {
          setLog((l) => [...l, `Row ${n + 2}: ${err.response?.data?.message || err.message}`]);
        }
      }
    } catch (err) { oops(err); }
    setBusy(false);
  };

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-3 text-sm">
      <h3 className="text-lg font-bold">Import books from Excel</h3>
      <button className="text-orange-600 font-semibold" onClick={template}>Download template</button>
      <input type="file" accept=".xlsx,.xls,.csv" disabled={busy} onChange={run} className="block" />
      <p className="text-xs text-slate-500">Classes: names separated by commas, "all", or blank.</p>
      {log.map((x) => <p key={x} className="text-xs">{x}</p>)}
    </section>
  );
}
