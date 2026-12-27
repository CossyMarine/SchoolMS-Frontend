import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, Field, inp, primary, btn, oops } from "./kit";

export default function OutstandingBooks() {
  const [issues, setIssues] = useState([]);
  const [q, setQ] = useState("");
  const [act, setAct] = useState(null);

  const load = () => API.get("/library/outstanding").then((r) => setIssues(r.data.issues)).catch(oops);
  useEffect(() => { load(); }, []);

  const set = (k) => (e) => setAct({ ...act, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    const { issue, type, condition, amount, note, dueDate } = act;
    try {
      if (type === "renew") await API.patch(`/library/issue/${issue._id}/renew`, { dueDate });
      else await API.patch(`/library/issue/${issue._id}/return`,
        { condition, note, ...(amount !== "" && { amount }) });
      toast.success(type === "renew" ? "Renewed" : "Return recorded");
      setAct(null); load();
    } catch (err) { oops(err); }
  };

  const shown = issues.filter((i) => `${i.copyCode} ${i.book?.title} ${i.borrower?.firstName} ${i.borrower?.lastName} ${i.borrower?.admissionNumber}`
    .toLowerCase().includes(q.toLowerCase()));

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm">
      <div className="p-4 border-b space-y-2">
        <h3 className="text-lg font-bold">Books on loan ({issues.length})</h3>
        <input className={inp} placeholder="Scan copy code, or search name / book" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="divide-y divide-slate-100">
        {shown.map((i) => (
          <div key={i._id} className={`p-4 flex flex-col sm:flex-row sm:items-center gap-2 ${i.isOverdue ? "bg-red-50/50" : ""}`}>
            <div className="flex-1 text-sm">
              <b>{i.book?.title}</b> <span className="font-mono text-xs">{i.copyCode}</span>
              <p className={`text-xs ${i.isOverdue ? "text-red-600" : "text-slate-500"}`}>
                {i.borrower?.firstName} {i.borrower?.lastName} · due {new Date(i.dueDate).toLocaleDateString("en-KE")}
              </p>
            </div>
            <button className={btn} onClick={() => setAct({ issue: i, type: "return", condition: "good", amount: "", note: "" })}>Return / report</button>
            <button className={btn} onClick={() => setAct({ issue: i, type: "renew", dueDate: "" })}>Renew</button>
          </div>
        ))}
        {!shown.length && <p className="p-6 text-center text-sm text-slate-400">Nothing found</p>}
      </div>
      {act && (
        <Modal title={`${act.issue.copyCode} · ${act.issue.book?.title}`} onClose={() => setAct(null)}>
          <form onSubmit={save} className="space-y-3">
            {act.type === "renew" ? (
              <Field label="New due date"><input required type="date" className={inp} value={act.dueDate} onChange={set("dueDate")} /></Field>
            ) : (
              <>
                <Field label="Outcome">
                  <select className={inp} value={act.condition} onChange={set("condition")}>
                    {["good", "damaged", "lost", "stolen"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Charge in KES (blank: lost uses replacement cost, others none)">
                  <input type="number" min="0" className={inp} value={act.amount} onChange={set("amount")} />
                </Field>
                <Field label="Note">
                  <input className={inp} required={act.condition === "stolen"} value={act.note} onChange={set("note")} />
                </Field>
              </>
            )}
            <button className={`${primary} w-full`}>Save</button>
          </form>
        </Modal>
      )}
    </section>
  );
}
