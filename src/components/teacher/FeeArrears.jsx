import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { downloadCSV } from "../../utils/csv";

const input = "border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white";

export default function FeeArrears() {
  const [students, setStudents] = useState(null);
  const [filter, setFilter] = useState("all");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    API.get("/teachers/my-class")
      .then((res) => setStudents(res.data.students))
      .catch((err) => {
        setStudents([]);
        toast.error(err.response?.data?.message || "Couldn't load fee balances");
      });
  }, []);

  if (!students) return <p className="text-sm text-slate-400">Loading…</p>;

  const owing = students.filter((s) => s.balance > 0);
  const owed = owing.reduce((t, s) => t + s.balance, 0);
  const rows = students
    .filter((s) => filter === "all" || (filter === "owing" ? s.balance > 0 : s.balance <= 0))
    .sort((a, b) => b.balance - a.balance);
  const exportRows = () =>
    downloadCSV("fee-arrears.csv", [["Adm", "Student", "Balance"], ...rows.map((s) => [s.admissionNumber, s.name, s.balance])]);

  const remind = async (studentIds, who) => {
    if (!window.confirm(`Send a fee reminder to ${who}?`)) return;
    setSending(true);
    try {
      const { data } = await API.post("/teachers/my-class/reminders", { studentIds }, { timeout: 60000 });
      toast.info(
        `SMS sent ${data.sent}, failed ${data.failed}, no phone ${data.noPhone} · in-app ${data.inApp}` +
          (data.skipped ? ` · ${data.skipped} skipped (reminded today)` : "")
      );
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't send reminders");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-bold flex-1">{owing.length} owing · KES {owed.toLocaleString()}</p>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className={input}>
          <option value="all">All students</option>
          <option value="owing">Owing only</option>
          <option value="clear">Cleared</option>
        </select>
        <button onClick={exportRows} className={`${input} font-semibold`}>Export CSV</button>
        <button
          onClick={() => remind(undefined, "all owing parents")}
          disabled={sending || !owing.length}
          className="bg-orange-500 disabled:opacity-50 text-white text-xs font-bold px-3 py-2 rounded-lg"
        >
          {sending ? "Sending…" : "Remind all"}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {rows.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
            <span className="flex-1"><b>{s.name}</b> <span className="text-slate-400">{s.admissionNumber}</span></span>
            <span className={`font-bold ${s.balance > 0 ? "text-red-600" : "text-emerald-600"}`}>
              {s.balance > 0 ? `KES ${s.balance.toLocaleString()}` : "Cleared"}
            </span>
            {s.balance > 0 && (
              <button onClick={() => remind([s.id], `${s.name}'s parent`)} disabled={sending} className="text-orange-600 font-semibold">
                Remind
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
