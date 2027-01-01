import { card, compact } from "./shared";
import OverviewToolbar from "./OverviewToolbar";

const PERIODS = [["year", "This Year"], ["t1", "Term 1"], ["t2", "Term 2"], ["t3", "Term 3"], ["today", "Today"], ["custom", "Custom"]];
const dateInput = "bg-white border border-[#E9D9CA] rounded-md px-2.5 py-1.5 text-xs";

function Figure({ label, value, note }) {
  return (
    <div className="min-w-0 px-3 sm:px-5 py-4">
      <p className="text-xs text-stone-500">{label}</p>
      <p className="text-lg sm:text-2xl font-bold tabular-nums tracking-tight mt-1">{value}</p>
      <p className="text-[11px] text-stone-500 mt-1">{note}</p>
    </div>
  );
}

export default function OverviewTop({
  year, summary: p, period, onPeriod, draft, onDraft, onApply, error,
  classes, classId, onClassChange, onOpenStudent, onNavigate,
}) {
  const byDate = period === "today" || period === "custom";
  const rate = p?.collectionRate ?? null;

  return (
    <section className={`${card} relative z-10`}>
      <div className="px-5 py-4 space-y-3 border-b border-[#EFE4DA]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight">School overview</h2>
            <p className="text-xs text-stone-500">{year || "No current academic year"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <OverviewToolbar classes={classes} classId={classId} onClassChange={onClassChange} onOpenStudent={onOpenStudent} />
            <button onClick={() => onNavigate("students")} className="bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold px-4 py-2 rounded-md">
              New admission
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs print:hidden">
          {PERIODS.map(([key, label]) => (
            <button key={key} onClick={() => onPeriod(key)} aria-pressed={period === key}
              className={`py-1 border-b-2 ${period === key ? "border-orange-600 text-stone-900 font-semibold" : "border-transparent text-stone-500 hover:text-stone-900"}`}>
              {label}
            </button>
          ))}
        </div>

        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <input type="date" aria-label="From" value={draft.from} onChange={(e) => onDraft({ ...draft, from: e.target.value })} className={dateInput} />
            <input type="date" aria-label="To" value={draft.to} min={draft.from} onChange={(e) => onDraft({ ...draft, to: e.target.value })} className={dateInput} />
            <button disabled={!draft.from || !draft.to} onClick={onApply}
              className="bg-stone-900 disabled:opacity-40 text-white text-xs font-semibold px-3 py-1.5 rounded-md">Apply</button>
          </div>
        )}
        {error && <p role="alert" className="text-xs font-semibold text-red-600">{error}</p>}
      </div>

      <div className="lg:grid lg:grid-cols-5">
        <div className="lg:col-span-2 px-5 py-4 border-b lg:border-b-0 lg:border-r border-[#EFE4DA]">
          <p className="text-xs text-stone-500">Fees collected</p>
          <p className="text-3xl lg:text-4xl font-bold tabular-nums tracking-tight mt-1">{p ? `KES ${compact(p.collected)}` : "—"}</p>
          {rate !== null && (
            <div className="h-1.5 bg-stone-100 mt-3" aria-hidden="true">
              <div className="h-full bg-orange-600" style={{ width: `${Math.min(100, Math.max(0, rate))}%` }} />
            </div>
          )}
          <p className="text-[11px] text-stone-500 mt-1.5">
            {!p ? "" : rate === null ? (byDate ? "Received in these dates" : "Nothing billed yet") : `${rate}% of KES ${compact(p.billed)} billed`}
          </p>
        </div>

        <div className="lg:col-span-3 grid grid-cols-3 divide-x divide-[#EFE4DA]">
          <Figure label="Fee arrears" value={p ? `KES ${compact(p.arrears)}` : "—"}
            note={p ? `${p.owing} balances open${byDate ? " this year" : ""}` : ""} />
          <Figure label="Enrolled" value={p ? p.students.toLocaleString() : "—"}
            note={p ? `${p.admitted} admitted in period` : ""} />
          <Figure label="Attendance" value={p?.attendance == null ? "—" : `${p.attendance}%`}
            note={p?.absentPerDay == null ? "No attendance recorded" : `${p.absentPerDay} absent per day`} />
        </div>
      </div>
    </section>
  );
}
