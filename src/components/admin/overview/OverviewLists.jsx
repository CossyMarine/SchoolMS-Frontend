// src/components/admin/overview/OverviewLists.jsx
import { card, kes, ago, humanize } from "./shared";

const Empty = ({ children }) => <p className="text-xs text-slate-400">{children}</p>;

function StudentRow({ s, onClick, value, tone }) {
  return (
    <button onClick={onClick} className="w-full flex items-center justify-between gap-2 text-left hover:bg-slate-50 rounded p-1 -m-1">
      <span className="min-w-0"><b className="block truncate">{s.name}</b><span className="text-slate-400">{s.className}</span></span>
      <span className={`font-semibold ${tone}`}>{value}</span>
    </button>
  );
}

export default function OverviewLists({ data, onNavigate, onOpenStudent, onOpenFees }) {
  return (
    <>
      <div className="grid lg:grid-cols-3 gap-6">
        <div className={`${card} lg:col-span-2 overflow-x-auto`}>
          <div className="px-5 py-4 flex items-center justify-between">
            <h3 className="font-bold text-sm">Highest arrears</h3>
            <button onClick={() => onNavigate("fees")} className="text-xs text-orange-600 font-semibold">View all</button>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-2.5">Adm</th>
                <th className="px-5 py-2.5">Student</th>
                <th className="px-5 py-2.5">Class</th>
                <th className="px-5 py-2.5">Balance</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.topArrears.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-6 text-center text-slate-400">No outstanding balances</td></tr>
              )}
              {data.topArrears.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-5 py-2.5 font-mono font-semibold">{s.admissionNumber}</td>
                  <td className="px-5 py-2.5">{s.name}</td>
                  <td className="px-5 py-2.5">{s.className}</td>
                  <td className="px-5 py-2.5 font-semibold text-red-600">{kes(s.balance)}</td>
                  <td className="px-5 py-2.5 text-right">
                    <button onClick={() => onOpenFees(s.id)} className="text-orange-600 font-semibold hover:underline">Open in Fees</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={`${card} p-5`}>
          <h3 className="font-bold text-sm mb-4">Recent activity</h3>
          {data.activity.length === 0 ? (
            <Empty>No activity yet</Empty>
          ) : (
            <div className="space-y-4 text-xs">
              {data.activity.slice(0, 6).map((a) => (
                <div key={a.id} className="flex gap-3">
                  <span className="w-2 h-2 mt-1.5 rounded-full bg-orange-400 flex-shrink-0" />
                  <div>
                    <p className="font-medium">{humanize(a.action)}{a.actorName ? <span className="text-slate-500 font-normal"> · {a.actorName}</span> : null}</p>
                    <span className="text-[10px] text-slate-400">{ago(a.at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className={`${card} p-5`}>
          <h3 className="font-bold text-sm mb-3">Top performers</h3>
          {data.topPerformers.length === 0 ? (
            <Empty>No approved results yet.</Empty>
          ) : (
            <div className="space-y-2.5 text-xs">
              {data.topPerformers.map((s) => (
                <StudentRow key={s.id} s={s} onClick={() => onOpenStudent(s.id)} value={`${s.mean}% · ${s.grade}`} tone="text-emerald-600" />
              ))}
            </div>
          )}
        </div>

        <div className={`${card} p-5`}>
          <h3 className="font-bold text-sm mb-3">Attendance watchlist</h3>
          {data.attendanceWatch.length === 0 ? (
            <Empty>Not enough attendance recorded yet.</Empty>
          ) : (
            <div className="space-y-2.5 text-xs">
              {data.attendanceWatch.map((s) => (
                <StudentRow key={s.id} s={s} onClick={() => onOpenStudent(s.id)} value={`${s.attPct}%`}
                  tone={s.attPct < data.lowAttendanceThreshold ? "text-red-600" : "text-orange-600"} />
              ))}
            </div>
          )}
        </div>

        <div className={`${card} p-5`}>
          <div className="flex justify-between mb-3">
            <h3 className="font-bold text-sm">Staff snapshot</h3>
            <button onClick={() => onNavigate("staff")} className="text-xs text-orange-600 font-semibold">Manage</button>
          </div>
          {data.staff.list.length === 0 ? (
            <Empty>No staff accounts yet</Empty>
          ) : (
            <div className="space-y-2.5 text-xs">
              {Object.entries(data.staff.roleCounts).map(([role, n]) => (
                <div key={role} className="flex justify-between"><span className="capitalize">{role}s</span><b>{n}</b></div>
              ))}
              <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
                {data.staff.list.map((s) => (
                  <div key={s.id} className="flex justify-between gap-2">
                    <span className="truncate">{s.fullName}</span>
                    <span className={`px-2 rounded-full ${s.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                      {s.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
