import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import ExportPreview from "../ExportPreview";
import { Chip } from "../admin/exams/examKit";
import { Kpi } from "./Cards";

const autoRemark = (mean) =>
  mean >= 80 ? "Excellent work. Keep it up."
  : mean >= 70 ? "Very good performance. Aim higher."
  : mean >= 60 ? "Good effort. There is room to improve."
  : mean >= 50 ? "Fair. More practice is needed."
  : "Needs close support and more effort.";

const button = "border border-slate-300 bg-white text-xs font-semibold px-3 py-2 rounded-lg";
const th = "px-4 py-3 whitespace-nowrap";
const td = "px-4 py-2.5 whitespace-nowrap";

export default function MyClass({ view }) {
  const [examId, setExamId] = useState("");
  const [data, setData] = useState(null);
  const [edits, setEdits] = useState({});
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    API.get("/teachers/my-class", { params: examId ? { examId } : {} })
      .then((res) => alive && setData(res.data))
      .catch((err) => alive && toast.error(err.response?.data?.message || "Couldn't load your class"));
    return () => { alive = false; };
  }, [examId]);

  if (!data) return <p className="text-sm text-slate-400">Loading…</p>;

  const isRemarks = view === "remarks";
  const locked = data.exam?.status === "approved";
  const remarkOf = (s) => edits[s.id] ?? s.remark;
  const money = (n) => (n > 0 ? `KES ${n.toLocaleString()}` : "Cleared");

  const rows = data.students.filter((s) => `${s.name} ${s.admissionNumber}`.toLowerCase().includes(search.toLowerCase()));
  if (isRemarks) rows.sort((a, b) => (a.position ?? 999) - (b.position ?? 999));

  const marked = data.students.filter((s) => s.mean !== null);
  const classMean = marked.length ? Math.round((marked.reduce((t, s) => t + s.mean, 0) / marked.length) * 10) / 10 : null;
  const best = [...marked].sort((a, b) => b.mean - a.mean)[0];
  const passRate = marked.length ? Math.round((marked.filter((s) => s.mean >= 50).length / marked.length) * 100) : null;

  const changeExam = (id) => {
    if (id === data.exam?._id) return;
    if (Object.keys(edits).length && !window.confirm("Discard unsaved remarks?")) return;
    setEdits({});
    setExamId(id);
  };

  const autoFill = () => {
    const next = { ...edits };
    data.students.forEach((s) => {
      if (s.mean !== null && !(next[s.id] ?? s.remark)) next[s.id] = autoRemark(s.mean);
    });
    setEdits(next);
  };

  const save = async () => {
    const remarks = Object.entries(edits).map(([studentId, remark]) => ({ studentId, remark }));
    setSaving(true);
    try {
      await API.put(`/exams/${data.exam._id}/remarks`, { classId: data.classId, remarks });
      setData((d) => ({ ...d, students: d.students.map((s) => (s.id in edits ? { ...s, remark: edits[s.id] } : s)) }));
      setEdits({});
      toast.success("Remarks saved");
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't save remarks");
    } finally {
      setSaving(false);
    }
  };

  const columns = isRemarks
    ? ["Position", "Adm No", "Student Name", ...data.subjects.map((x) => x.name), "Mean", "Remark"]
    : ["Position", "Adm No", "Student Name", "Mean", "Attendance %", "Fee balance (KES)"];
  const exportRows = rows.map((s) =>
    (isRemarks
      ? [s.position, s.admissionNumber, s.name, ...data.subjects.map((x) => s.scores[x.id]), s.mean, remarkOf(s)]
      : [s.position, s.admissionNumber, s.name, s.mean, s.attendance, s.balance]
    ).map((v) => v ?? "—"));

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{data.className} · {isRemarks ? "Results & Remarks" : "My Students"}</h2>
      <div className="flex flex-wrap gap-2">
        {data.exams.map((e) => <Chip key={e._id} on={e._id === data.exam?._id} onClick={() => changeExam(e._id)}>{e.name} · {e.term}</Chip>)}
        {!data.exams.length && <p className="text-xs text-slate-400">No exams yet.</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" className={`${button} flex-1 min-w-[10rem]`} />
        <ExportPreview
          title={`${data.className} ${isRemarks ? "results" : "student list"} ${data.exam?.name || ""} ${data.exam?.term || ""}`.replace(/\s+/g, " ")}
          year={data.exam?.academicYear}
          columns={columns}
          rows={exportRows}
        />
        {isRemarks && data.exam && !locked && (
          <>
            <button onClick={autoFill} className={button}>Auto-fill remarks</button>
            <button onClick={save} disabled={saving || !Object.keys(edits).length}
              className="bg-orange-500 disabled:opacity-50 text-white text-xs font-bold px-3 py-2 rounded-lg">
              {saving ? "Saving…" : "Save remarks"}
            </button>
          </>
        )}
      </div>

      {isRemarks && (
        <div className="grid grid-cols-3 gap-3">
          <Kpi label="Class mean" value={classMean === null ? "—" : `${classMean}%`} />
          <Kpi label="Top learner" value={best ? `${best.name} (${best.mean}%)` : "—"} />
          <Kpi label="Pass rate" value={passRate === null ? "—" : `${passRate}%`} />
        </div>
      )}
      {isRemarks && locked && <p className="text-xs text-slate-500">This exam is approved, so remarks are locked.</p>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500">
            <tr>
              <th className={th}>Pos</th>
              <th className={th}>Adm</th>
              <th className={th}>Student</th>
              {isRemarks && data.subjects.map((s) => <th key={s.id} className={th}>{s.name}</th>)}
              <th className={th}>Mean</th>
              {isRemarks ? <th className={th}>Remark</th> : <><th className={th}>Attendance</th><th className={th}>Fee balance</th></>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((s) => (
              <tr key={s.id}>
                <td className={td}>{s.position ?? "—"}</td>
                <td className={`${td} font-mono`}>{s.admissionNumber}</td>
                <td className={`${td} font-semibold`}>{s.name}</td>
                {isRemarks && data.subjects.map((x) => <td key={x.id} className={td}>{s.scores[x.id] ?? "—"}</td>)}
                <td className={`${td} font-bold`}>{s.mean ?? "—"}</td>
                {isRemarks ? (
                  <td className="px-4 py-2.5">
                    <input value={remarkOf(s)} onChange={(e) => setEdits((x) => ({ ...x, [s.id]: e.target.value }))}
                      disabled={locked || !data.exam} maxLength={500}
                      className="w-64 border border-slate-200 rounded px-2 py-1.5 disabled:bg-slate-50" />
                  </td>
                ) : (
                  <>
                    <td className={td}>{s.attendance === null ? "—" : `${s.attendance}%`}</td>
                    <td className={`${td} ${s.balance > 0 ? "text-red-600" : "text-emerald-600"}`}>{money(s.balance)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
