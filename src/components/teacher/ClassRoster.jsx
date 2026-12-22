import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { downloadCSV } from "../../utils/csv";

const input = "border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white";

export default function ClassRoster({ assignments, initialIndex = 0 }) {
  const [idx, setIdx] = useState(initialIndex);
  const [q, setQ] = useState("");
  const [data, setData] = useState({ exam: null, rows: [] });
  const a = assignments[idx];

  useEffect(() => {
    if (!a?.class) return;
    let alive = true;
    setData({ exam: null, rows: [] });
    (async () => {
      const classId = a.class._id;
      const [roster, exams] = await Promise.all([
        API.get("/students/roster", { params: { classId, stream: a.stream || undefined } }),
        API.get("/exams", { params: { classId } }),
      ]);
      const exam = exams.data.exams[0] || null;
      const results = exam ? (await API.get(`/exams/${exam._id}/class/${classId}`)).data.results : [];
      const mine = new Map(results.filter((r) => r.subject?._id === a.subject?._id).map((r) => [r.student?._id, r]));
      const rows = roster.data.students.map((s) => ({ ...s, result: mine.get(s._id) }));
      if (alive) setData({ exam, rows });
    })().catch(() => alive && toast.error("Couldn't load the class list"));
    return () => { alive = false; };
  }, [a]);

  if (!assignments.length) return <p className="text-sm text-slate-400">No classes assigned yet.</p>;

  const comps = data.exam?.components || [];
  const score = (r, c) => r?.scores.find((s) => s.componentId === c._id)?.score ?? "";
  const complete = (r) => r && r.scores.length === comps.length;
  const totals = data.rows.filter((s) => complete(s.result)).map((s) => s.result.totalPercentage);
  const avg = totals.length ? totals.reduce((x, y) => x + y, 0) / totals.length : null;

  const headers = ["Adm", "Student", ...comps.map((c) => c.name), "Total", "Grade", "vs. avg"];
  const table = data.rows
    .filter((s) => `${s.firstName} ${s.lastName} ${s.admissionNumber}`.toLowerCase().includes(q.toLowerCase()))
    .map((s) => ({
      id: s._id,
      cells: [
        s.admissionNumber,
        `${s.firstName} ${s.lastName}`,
        ...comps.map((c) => score(s.result, c)),
        complete(s.result) ? s.result.totalPercentage : "",
        complete(s.result) ? s.result.grade : "",
        complete(s.result) ? Math.round((s.result.totalPercentage - avg) * 10) / 10 : "",
      ],
    }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select value={idx} onChange={(e) => setIdx(Number(e.target.value))} className={input}>
          {assignments.map((x, i) => (
            <option key={i} value={i}>{x.class?.name} {x.stream} · {x.subject?.name}</option>
          ))}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or adm no" className={input} />
        <button
          onClick={() => downloadCSV(`${a.class?.name}-${a.subject?.name}.csv`, [headers, ...table.map((r) => r.cells)])}
          className={`${input} font-semibold`}
        >
          Export CSV
        </button>
      </div>
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>{headers.map((h) => <th key={h} className="px-4 py-3 whitespace-nowrap">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {table.map((r) => (
              <tr key={r.id}>
                {r.cells.map((v, i) => <td key={i} className="px-4 py-2 whitespace-nowrap">{v === "" ? "—" : v}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
