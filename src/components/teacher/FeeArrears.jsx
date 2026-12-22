import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { downloadCSV } from "../../utils/csv";

const input = "border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white";

export default function FeeArrears() {
  const [students, setStudents] = useState(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    API.get("/teachers/my-class")
      .then((res) => setStudents(res.data.students))
      .catch((err) => {
        setStudents([]);
        toast.error(err.response?.data?.message || "Couldn't load fee balances");
      });
  }, []);

  if (!students) return <p className="text-sm text-slate-400">Loading…</p>;

  const owed = students.reduce((t, s) => t + s.balance, 0);
  const rows = students
    .filter((s) => filter === "all" || (filter === "owing" ? s.balance > 0 : s.balance <= 0))
    .sort((a, b) => b.balance - a.balance);
  const exportRows = () =>
    downloadCSV("fee-arrears.csv", [["Adm", "Student", "Balance"], ...rows.map((s) => [s.admissionNumber, s.name, s.balance])]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-bold flex-1">
          {students.filter((s) => s.balance > 0).length} owing · KES {owed.toLocaleString()}
        </p>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className={input}>
          <option value="all">All students</option>
          <option value="owing">Owing only</option>
          <option value="clear">Cleared</option>
        </select>
        <button onClick={exportRows} className={`${input} font-semibold`}>Export CSV</button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {rows.map((s) => (
          <div key={s.id} className="flex justify-between gap-3 px-4 py-3 text-xs">
            <span><b>{s.name}</b> <span className="text-slate-400">{s.admissionNumber}</span></span>
            <span className={`font-bold ${s.balance > 0 ? "text-red-600" : "text-emerald-600"}`}>
              {s.balance > 0 ? `KES ${s.balance.toLocaleString()}` : "Cleared"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
