import { useEffect, useState } from "react";
import API from "../../api/axios";
import { usePeriods } from "../../utils/timetable";
import { Kpi, Panel } from "../teacher/Cards";
import StudentInsights from "./StudentInsights";

const list = (value) => (Array.isArray(value) ? value : []);

export default function StudentOverview({ studentId }) {
  const [periods] = usePeriods();
  const [data, setData] = useState({});

  useEffect(() => {
    let alive = true;
    setData({});
    const load = (key, url, pick) =>
      API.get(url)
        .then((res) => {
          const value = pick(res.data); // read here, so a bad response is caught below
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
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];
  const today = slots.filter((s) => s.day === day).sort((a, b) => a.period - b.period);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Kpi
          label="Attendance"
          value={attendance?.totalDays ? `${attendance.percentage}%` : "—"}
          alert={attendance?.totalDays > 0 && attendance.percentage < 85}
        />
        <Kpi
          label="Fee balance"
          value={balance === undefined ? "—" : balance > 0 ? `KES ${balance.toLocaleString()}` : "Cleared"}
          alert={balance > 0}
        />
        <Kpi label="Average (latest exam)" value={latest ? `${Math.round(latest.student * 10) / 10}%` : "—"} />
      </div>

      <StudentInsights studentId={studentId} />

      <div className="grid md:grid-cols-3 gap-4">
        <Panel title="Today's timetable" empty="No lessons today.">
          {today.map((s) => (
            <p key={s._id}>
              <b>{periods[s.period - 1]}</b> {s.subject?.name} · {s.teacher?.user?.fullName}
            </p>
          ))}
        </Panel>
        <Panel title="Upcoming" empty="No upcoming events.">
          {events.map((ev) => <p key={ev._id}><b>{ev.date}</b> · {ev.title}</p>)}
        </Panel>
        <Panel title="Latest notices" empty="No notices yet.">
          {notices.map((n) => <p key={n._id}><b>{n.title}</b><br />{n.body}</p>)}
        </Panel>
      </div>
    </div>
  );
}
