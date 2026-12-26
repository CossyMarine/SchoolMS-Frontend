import { card, kes, ago, humanize } from "./shared";
import { downloadCSV } from "../../../utils/csv";

const Empty = ({ children }) => <p className="text-xs text-slate-400">{children}</p>;
const outline = "bg-white border border-[#E9D9CA] hover:border-orange-500 rounded-xl text-xs font-bold px-3 py-2";

function StudentRow({ s, onClick, value }) {
  return (
    <button onClick={onClick} className="w-full flex items-center justify-between gap-2 text-left hover:bg-orange-50 rounded p-1">
      <span className="min-w-0"><b className="block truncate">{s.name}</b><span className="text-slate-400">{s.className}</span></span>
      <span className="font-semibold text-orange-700">{value}</span>
    </button>
  );
}

export default function OverviewLists({ data, summary, onNavigate, onOpenStudent, onOpenFees }) {
  const receipts = summary?.receipts || [];
  const exportCsv = () =>
    downloadCSV("receipts.csv", [
      ["Receipt", "Date", "Learner", "Class", "Amount", "Status"],
      ...receipts.map((r) => [r.receipt, r.date, r.student, r.className, r.amount, r.status]),
    ]);

  return (
    <>
      <div className="grid xl:grid-cols-12 gap-5">
        <div className={`${card} xl:col-span-7 p-5 min-w-0`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h3 className="font-extrabold text-sm">Recent fee receipts</h3>
            <button onClick={exportCsv} disabled={!receipts.length} className={`${outline} disabled:opacity-50`}>
              <i className="fa-solid fa-download mr-1.5" />Export CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="text-stone-400 uppercase border-b border-[#EFE4DA]">
                <tr>{["Receipt", "Learner", "Class", "Amount", "Status"].map((h) => <th key={h} className="py-2.5 pr-3">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-[#EFE4DA]">
                {!receipts.length && <tr><td colSpan={5} className="py-6 text-center text-slate-400">No receipts in this period</td></tr>}
                {receipts.slice(0, 6).map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-3">
                      <button onClick={() => onOpenFees(r.studentId)} className="font-bold text-orange-700 hover:underline">{r.receipt}</button>
                    </td>
                    <td className="py-3 pr-3 font-semibold">{r.student}</td>
                    <td className="py-3 pr-3 text-stone-600">{r.className}</td>
                    <td className="py-3 pr-3 font-bold">{kes(r.amount)}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded-md font-bold capitalize ${r.status === "completed" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={`${card} xl:col-span-5 p-5 flex flex-col`}>
          <h3 className="font-extrabold text-sm mb-3">Recent activity</h3>
          <div className="space-y-2 flex-1 text-xs">
            {!data.activity.length && <Empty>No activity yet</Empty>}
            {data.activity.slice(0, 5).map((a) => (
              <div key={a.id} className="bg-[#FFFBF7] border border-[#F2E7DD] rounded-xl p-3">
                <p className="font-semibold">{humanize(a.action)}{a.actorName && <span className="font-normal text-slate-500"> by {a.actorName}</span>}</p>
                <p className="text-[11px] text-stone-400">{ago(a.at)}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 pt-4 mt-4 border-t border-[#EFE4DA]">
            <button onClick={() => onNavigate("results")} className={outline}><i className="fa-solid fa-pen-to-square text-orange-600 mr-1.5" />Enter marks</button>
            <button onClick={() => onNavigate("reports")} className={outline}><i className="fa-solid fa-print text-orange-600 mr-1.5" />Report cards</button>
          </div>
        </div>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <div className="px-5 py-4 flex justify-between">
          <h3 className="font-extrabold text-sm">Highest arrears</h3>
          <button onClick={() => onNavigate("fees")} className="text-xs text-orange-600 font-semibold">View all</button>
        </div>
        <table className="w-full text-left text-xs">
          <tbody className="divide-y divide-[#EFE4DA]">
            {!data.topArrears.length && <tr><td className="px-5 py-6 text-center text-slate-400">No outstanding balances</td></tr>}
            {data.topArrears.map((s) => (
              <tr key={s.id}>
                <td className="px-5 py-2.5 font-semibold">{s.admissionNumber}</td>
                <td className="px-5 py-2.5">{s.name}</td>
                <td className="px-5 py-2.5">{s.className}</td>
                <td className="px-5 py-2.5 font-semibold text-amber-700">{kes(s.balance)}</td>
                <td className="px-5 py-2.5 text-right">
                  <button onClick={() => onOpenFees(s.id)} className="text-orange-600 font-semibold hover:underline">Open in Fees</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className={`${card} p-5`}>
          <h3 className="font-extrabold text-sm mb-3">Top performers</h3>
          <div className="space-y-2 text-xs">
            {!data.topPerformers.length && <Empty>No approved results yet.</Empty>}
            {data.topPerformers.map((s) => <StudentRow key={s.id} s={s} onClick={() => onOpenStudent(s.id)} value={`${s.mean}% · ${s.grade}`} />)}
          </div>
        </div>
        <div className={`${card} p-5`}>
          <h3 className="font-extrabold text-sm mb-3">Attendance watchlist</h3>
          <div className="space-y-2 text-xs">
            {!data.attendanceWatch.length && <Empty>Not enough attendance recorded yet.</Empty>}
            {data.attendanceWatch.map((s) => <StudentRow key={s.id} s={s} onClick={() => onOpenStudent(s.id)} value={`${s.attPct}%`} />)}
          </div>
        </div>
        <div className={`${card} p-5`}>
          <div className="flex justify-between mb-3">
            <h3 className="font-extrabold text-sm">Staff snapshot</h3>
            <button onClick={() => onNavigate("staff")} className="text-xs text-orange-600 font-semibold">Manage</button>
          </div>
          <div className="space-y-2 text-xs">
            {!data.staff.list.length && <Empty>No staff accounts yet</Empty>}
            {Object.entries(data.staff.roleCounts).map(([role, n]) => (
              <div key={role} className="flex justify-between"><span className="capitalize">{role}s</span><b>{n}</b></div>
            ))}
            {data.staff.list.map((s) => (
              <div key={s.id} className="flex justify-between gap-2 text-slate-600">
                <span className="truncate">{s.fullName}</span>
                <span>{s.isActive ? "Active" : "Inactive"}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
