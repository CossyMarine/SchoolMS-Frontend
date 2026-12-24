import { useEffect, useState } from "react";
import API from "../../api/axios";
import { usePeriods } from "../../utils/timetable";
import StudentInsights from "./StudentInsights";

const list = (value) => (Array.isArray(value) ? value : []);
const r1 = (n) => Math.round(n * 10) / 10;

function Stat({ icon, label, value, note, alert }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3">
      <span className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center ${alert ? "bg-red-50 text-red-600" : "bg-orange-50 text-orange-600"}`}>
        <i className={`fa-solid ${icon}`} />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className={`text-xl font-bold ${alert ? "text-red-600" : "text-slate-900"}`}>{value}</p>
        {note && <p className="text-[11px] text-slate-400">{note}</p>}
      </div>
    </div>
  );
}

function Box({ icon, title, empty, children }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-5">
      <h3 className="font-bold text-sm mb-3"><i className={`fa-solid ${icon} text-orange-500 mr-2`} />{title}</h3>
      {children.length ? <div className="divide-y divide-slate-100 text-xs">{children}</div> : <p className="text-xs text-slate-400">{empty}</p>}
    </div>
  );
}

export default function StudentOverview({ studentId }) {
  const [periods] = usePeriods();
  const [data, setData] = useState({});

  useEffect(() => {
    let alive = true;
    setData({});
    const load = (key, url, pick) =>
      API.get(url)
        .then((res) => {
          const value = pick(res.data);
          if (alive) setData((d) => ({ ...d, [key]: value }));
        })
        .catch((err) => console.error(`Couldn't load ${key}`, err));

    load("attendance", `/attendance/student/${studentId}/summary`, (r) => r);
    load("invoices", `/fees/student/${studentId}`, (r) => list(r.invoices));
    load("trend", `/students/${studentId}/insights`, (r) => list(r.trend));
    load("slots", `/timetable/student/${studentId}`, (r) => list(r.slots));
    load("notices", "/messages/notifications", (r) => list(r.notifications).slice(0, 3));
    load("events", "/events", (r) => list(r.events).slice(0, 4));
    return () => { alive = false; };
  }, [studentId]);

  const { attendance, invoices, trend = [], slots = [], notices = [], events = [] } = data;
  const balance = invoices?.reduce((t, i) => t + Math.max(0, i.balance || 0), 0);
  const latest = trend[trend.length - 1];
  const change = trend.length > 1 ? r1(latest.student - trend[trend.length - 2].student) : null;
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];
  const today = slots.filter((s) => s.day === day).sort((a, b) => a.period - b.period);

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-3 gap-3">
        <Stat icon="fa-calendar-check" label="Attendance"
          value={attendance?.totalDays ? `${attendance.percentage}%` : "—"}
          alert={attendance?.totalDays > 0 && attendance.percentage < 85} />
        <Stat icon="fa-wallet" label="Fee balance"
          value={balance === undefined ? "—" : balance > 0 ? `KES ${balance.toLocaleString()}` : "Cleared"}
          alert={balance > 0} />
        <Stat icon="fa-chart-line" label="Latest exam average"
          value={latest ? `${r1(latest.student)}%` : "—"}
          note={change === null ? null : change === 0 ? "No change" : `${change > 0 ? "▲" : "▼"} ${Math.abs(change)} from last exam`} />
      </div>

      <StudentInsights studentId={studentId} />

      <div className="grid md:grid-cols-3 gap-4">
        <Box icon="fa-clock" title="Today’s lessons" empty="No lessons today.">
          {today.map((s) => (
            <div key={s._id} className="flex gap-3 py-2">
              <b className="w-12 shrink-0 text-orange-600">{periods[s.period - 1]}</b>
              <div><p className="font-semibold">{s.subject?.name}</p><p className="text-slate-500">{s.teacher?.user?.fullName}</p></div>
            </div>
          ))}
        </Box>
        <Box icon="fa-calendar-days" title="Upcoming" empty="No upcoming events.">
          {events.map((ev) => <div key={ev._id} className="py-2"><p className="font-semibold">{ev.title}</p><p className="text-slate-500">{ev.date}</p></div>)}
        </Box>
        <Box icon="fa-bell" title="Latest notices" empty="No notices yet.">
          {notices.map((n) => <div key={n._id} className="py-2"><p className="font-semibold">{n.title}</p><p className="text-slate-500">{n.body}</p></div>)}
        </Box>
      </div>
    </div>
  );
}
