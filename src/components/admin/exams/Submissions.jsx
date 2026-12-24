import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");

export default function Submissions() {
  const [exams, setExams] = useState([]);
  const [examId, setExamId] = useState("");
  const [list, setList] = useState([]);
  const [returning, setReturning] = useState("");
  const [note, setNote] = useState("");
  const exam = exams.find((e) => e._id === examId);

  useEffect(() => {
    API.get("/exams").then((r) => setExams(r.data.exams.filter((e) => e.status === "open"))).catch(fail);
  }, []);

  const load = () => examId && API.get(`/exams/${examId}/submissions`).then((r) => setList(r.data.submissions)).catch(fail);
  useEffect(() => { setList([]); setReturning(""); load(); }, [examId]);

  const submit = (row) =>
    API.post(`/exams/${examId}/submissions`, { classId: row.class, subjectId: row.subject })
      .then(() => { toast.success("Submitted"); load(); }).catch(fail);
  const sendBack = (id) =>
    API.post(`/exams/${examId}/submissions/${id}/return`, { note })
      .then(() => { toast.success("Returned for correction"); setReturning(""); setNote(""); load(); }).catch(fail);

  return (
    <div className="space-y-3">
      <Card title="Open exams">
        <div className="flex flex-wrap gap-2">
          {exams.map((e) => <Chip key={e._id} on={e._id === examId} onClick={() => setExamId(e._id)}>{e.name} · {e.term}</Chip>)}
          {!exams.length && <p className="text-xs text-slate-400">No open exams.</p>}
        </div>
      </Card>

      {exam?.classes.map((c) => (
        <Card key={c._id} title={c.name}>
          {(exam.subjects || []).filter((s) => s.class === c._id).map((row) => {
            const mine = list.filter((x) => x.class === row.class && x.subject === row.subject);
            return (
              <div key={row.subject} className="border border-slate-200 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <b className="text-sm">{row.subjectName}</b>
                  {!mine.some((x) => !x.stream && x.status === "submitted") && <Chip onClick={() => submit(row)}>Submit whole class</Chip>}
                </div>
                {!mine.length && <p className="text-xs text-amber-700">Not submitted</p>}
                {mine.map((x) => (
                  <div key={x._id} className="text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className={x.status === "submitted" ? "text-emerald-700" : "text-red-600"}>
                        {x.stream || "Whole class"}: {x.status === "submitted" ? `submitted by ${x.submittedBy?.fullName || "—"}` : `returned: ${x.note}`}
                      </span>
                      {x.status === "submitted" && <Chip onClick={() => { setReturning(x._id); setNote(""); }}>Return</Chip>}
                    </div>
                    {returning === x._id && (
                      <div className="flex gap-2">
                        <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="What needs correcting?"
                          className="flex-1 border border-slate-200 rounded-lg px-3 py-2" />
                        <Chip on disabled={!note.trim()} onClick={() => sendBack(x._id)}>Send</Chip>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </Card>
      ))}
    </div>
  );
}
