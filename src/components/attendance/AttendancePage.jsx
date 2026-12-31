import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "react-toastify";
import API from "../../api/axios";
import Register from "./Register";
import {
  ClassPicker, ErrorBox, Skeleton, addDays, card, errorText, get, input, nice, primary, todayKey, useClasses, weekday,
} from "./shared";

const range = (preset) => {
  const to = todayKey();
  if (preset === "week") return { from: addDays(to, -((weekday(to) + 6) % 7)), to };
  if (preset === "month") return { from: addDays(to, -30), to };
  return {}; // server default: current term
};

function RangeSelect({ value, onChange }) {
  return (
    <select aria-label="Period" value={value} onChange={(e) => onChange(e.target.value)} className={input}>
      <option value="term">This term</option>
      <option value="week">This week</option>
      <option value="month">Last 30 days</option>
    </select>
  );
}

export default function AttendancePage() {
  const [view, setView] = useState("today");
  const [sel, setSel] = useState({ classId: "", stream: "" });
  const classes = useClasses();
  const open = (row) => { setSel({ classId: row.classId, stream: row.stream }); setView("class"); };

  return (
    <div className="space-y-4">
      <div className="flex gap-1 bg-slate-100 rounded-lg p-1 w-fit text-sm font-semibold">
        {[["today", "Today"], ["class", "Class details"], ["rankings", "Rankings"]].map(([k, label]) => (
          <button key={k} onClick={() => setView(k)} className={`px-3 py-1.5 rounded-md ${view === k ? "bg-white text-orange-600" : "text-slate-500"}`}>
            {label}
          </button>
        ))}
      </div>
      {view === "today" && <Today onOpen={open} />}
      {view === "class" && (
        <>
          <ClassPicker classes={classes.data} value={sel} onChange={setSel} />
          {sel.classId ? (
            <ClassDetail key={`${sel.classId}|${sel.stream}`} {...sel} title={classes.data?.find((c) => c._id === sel.classId)?.name} />
          ) : (
            <p className="text-sm text-slate-500">Choose a class to see its attendance.</p>
          )}
        </>
      )}
      {view === "rankings" && <Rankings classes={classes.data} />}
    </div>
  );
}

function Today({ onOpen }) {
  const client = useQueryClient();
  const q = useQuery({ queryKey: ["att-overview"], queryFn: () => get("/attendance/overview") });
  const [date, setDate] = useState(todayKey);
  const [reason, setReason] = useState("");

  const closeSchool = async () => {
    if (!reason.trim()) return toast.error("Enter a reason");
    if (!confirm(`Close the whole school on ${nice(date)}?`)) return;
    try {
      await API.post("/calendar/entries", { title: reason.trim(), type: "closure", start: date, end: date, attendanceRequired: false });
      toast.success("School marked closed");
      setReason("");
      client.invalidateQueries();
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  if (q.isLoading) return <Skeleton rows={5} className="h-20" />;
  if (q.isError) return <ErrorBox error={q.error} retry={q.refetch} />;

  const { rows, term, enforcingFrom } = q.data;
  const count = (s) => rows.filter((r) => r.todayStatus === s).length;
  const skipped = rows.filter((r) => r.missing.length).length;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">{term ? `${term.term} ${term.year}, week ${term.week}` : "Outside term"}</h2>
        <p className="text-sm text-slate-600">
          {count("marked")} marked, {count("pending")} waiting, {count("not_required")} not required. {skipped} with skipped days.
        </p>
        {!enforcingFrom && <p className="text-sm text-amber-700">Set the register start date in Settings, or skipped days won't show.</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((r) => (
          <button key={`${r.classId}|${r.stream}`} onClick={() => onOpen(r)} className={`${card} p-4 text-left hover:border-orange-400`}>
            <div className="flex justify-between gap-2">
              <span className="font-semibold">{r.name}</span>
              <span className={`text-sm font-semibold ${r.todayStatus === "pending" ? "text-amber-600" : "text-slate-600"}`}>
                {r.todayStatus === "marked" ? (r.rate === null ? "Marked" : `${r.rate}% present`) : r.todayStatus === "pending" ? "Waiting" : "Not required"}
              </span>
            </div>
            <p className="text-xs text-slate-500">{r.teacher || "No class teacher"}</p>
            {r.explanation && <p className="mt-2 text-xs text-red-600">{r.explanation}</p>}
          </button>
        ))}
      </div>

      <div className={`${card} p-4 space-y-2`}>
        <h3 className="text-sm font-bold">Mark school closed</h3>
        <div className="flex flex-wrap gap-2">
          <input type="date" aria-label="Closed date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" maxLength={120} className={input} />
          <button onClick={closeSchool} className={primary}>Mark closed</button>
        </div>
      </div>
    </div>
  );
}

function ClassDetail({ classId, stream, title }) {
  const client = useQueryClient();
  const [preset, setPreset] = useState("term");
  const [date, setDate] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [sort, setSort] = useState("name");
  const params = { stream, ...range(preset) };
  const q = useQuery({ queryKey: ["att-class", classId, params], queryFn: () => get(`/attendance/class/${classId}`, params) });

  const waive = async (day) => {
    const reason = prompt(`Why is no register needed on ${nice(day)}?`);
    if (!reason?.trim()) return;
    try {
      await API.post("/calendar/entries", { title: reason.trim(), type: "waiver", start: day, end: day, classId, stream, attendanceRequired: false });
      toast.success("Day waived");
      setDate(null);
      client.invalidateQueries();
    } catch (err) {
      toast.error(errorText(err));
    }
  };

  if (q.isLoading) return <Skeleton rows={3} className="h-40" />;
  if (q.isError) return <ErrorBox error={q.error} retry={q.refetch} />;

  const { days, students } = q.data;
  const marked = days.filter((d) => d.rate !== null);
  const average = marked.length ? Math.round(marked.reduce((a, d) => a + d.rate, 0) / marked.length) : null;
  const sorted = [...students].sort((a, b) =>
    sort === "best" ? (b.rate ?? -1) - (a.rate ?? -1) : sort === "worst" ? b.absent - a.absent : 0
  );
  const tone = (d) =>
    d.state === "missing" ? "bg-white border-2 border-red-500 text-red-600"
    : d.state === "closed" ? "bg-slate-200 text-slate-500"
    : d.rate === null ? "bg-slate-50 text-slate-400"
    : d.rate >= 90 ? "bg-emerald-600 text-white"
    : d.rate >= 75 ? "bg-amber-400 text-slate-900"
    : "bg-red-600 text-white";
  const selected = days.find((d) => d.date === date);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <RangeSelect value={preset} onChange={setPreset} />
        <p className="text-sm font-semibold">{average === null ? "No registers yet" : `${average}% average attendance`}</p>
      </div>

      <div className={`${card} p-4`}>
        <div className="grid grid-cols-5 gap-1 max-w-md">
          {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => <span key={d} className="text-xs text-slate-500 text-center">{d}</span>)}
          {days.length > 0 && Array.from({ length: weekday(days[0].date) - 1 }, (_, i) => <span key={i} />)}
          {days.map((d) => (
            <button key={d.date} onClick={() => setDate(d.date)} title={d.reason || d.state}
              aria-label={`${nice(d.date)}, ${d.rate !== null ? `${d.rate}% present` : d.state}`}
              className={`h-10 rounded-md text-xs font-semibold ${tone(d)} ${date === d.date ? "ring-2 ring-orange-500 ring-offset-1" : ""}`}>
              {Number(d.date.slice(8))}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">Green 90% or more, amber 75–89%, red below 75%, red outline skipped, grey closed.</p>
      </div>

      {selected && selected.date <= todayKey() && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold">{nice(selected.date)}{selected.reason ? `: ${selected.reason}` : ""}</h3>
          {selected.state === "missing" && (
            <button onClick={() => waive(selected.date)} className="text-sm font-semibold text-red-600 underline">Waive this day</button>
          )}
          <Register classId={classId} stream={stream} date={date} setDate={setDate} title={title} />
        </div>
      )}

      {marked.length > 1 && (
        <div className={`${card} p-3 h-56`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={marked}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="date" tickFormatter={(k) => k.slice(5)} fontSize={11} />
              <YAxis domain={[0, 100]} width={32} fontSize={11} />
              <Tooltip labelFormatter={nice} formatter={(v) => [`${v}%`, "Present"]} />
              <Line dataKey="rate" stroke="#f97316" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold">Students ({students.length})</h3>
        <select aria-label="Sort students" value={sort} onChange={(e) => setSort(e.target.value)} className={input}>
          <option value="name">By name</option>
          <option value="best">Most present</option>
          <option value="worst">Most absent</option>
        </select>
      </div>
      <div className={`${card} divide-y divide-slate-100`}>
        {sorted.map((s) => (
          <div key={s._id} className="px-4 py-3">
            <button onClick={() => setOpenId(openId === s._id ? null : s._id)} aria-expanded={openId === s._id} className="w-full flex justify-between gap-2 text-left">
              <span>
                <span className="block text-sm font-medium">{s.firstName} {s.lastName}</span>
                <span className="block text-xs text-slate-500">{s.present} present, {s.absent} absent, {s.late} late</span>
                {s.streak >= 2 && <span className="block text-xs font-semibold text-red-600">Absent {s.streak} days in a row</span>}
              </span>
              <span className="text-sm font-bold">{s.rate === null ? "–" : `${s.rate}%`}</span>
            </button>
            {openId === s._id && (
              <div className="mt-2 space-y-2 text-xs">
                {s.guardians?.length ? s.guardians.map((g, i) => (
                  <p key={i}>{g.name} ({g.relationship || "guardian"}) {g.phone && <a href={`tel:${g.phone}`} className="text-orange-600 underline">{g.phone}</a>}</p>
                )) : <p className="text-slate-500">No guardian contacts recorded.</p>}
                <div className="flex flex-wrap gap-1">
                  {s.recent.map((h) => (
                    <span key={h.date} className={`rounded px-1.5 py-1 ${h.status === "absent" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600"}`}>
                      {h.date.slice(5)} {h.status}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Rankings({ classes }) {
  const [sel, setSel] = useState({ classId: "", stream: "" });
  const [preset, setPreset] = useState("term");
  const [min, setMin] = useState(5);
  const params = { classId: sel.classId || undefined, stream: sel.stream || undefined, min, ...range(preset) };
  const q = useQuery({ queryKey: ["att-rankings", params], queryFn: () => get("/attendance/rankings", params) });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ClassPicker classes={classes} value={sel} onChange={setSel} allowAll />
        <RangeSelect value={preset} onChange={setPreset} />
        <label className="text-sm">Minimum days <input type="number" min="1" value={min} onChange={(e) => setMin(e.target.value)} className={`${input} w-20`} /></label>
      </div>
      {q.isLoading ? <Skeleton rows={6} /> : q.isError ? <ErrorBox error={q.error} retry={q.refetch} /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {[["Most present", q.data.mostPresent], ["Most absent", q.data.mostAbsent.filter((r) => r.absent > 0)]].map(([label, list]) => (
            <div key={label} className={`${card} p-4`}>
              <h3 className="text-sm font-bold mb-2">{label}</h3>
              {list.length === 0 && <p className="text-sm text-slate-500">Nothing to show for this period.</p>}
              <ol className="list-decimal pl-5 space-y-2 text-sm">
                {list.map((r) => (
                  <li key={r._id}>
                    {r.firstName} {r.lastName}
                    <span className="block text-xs text-slate-500">{r.percentage}% present, {r.absent} absent</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
