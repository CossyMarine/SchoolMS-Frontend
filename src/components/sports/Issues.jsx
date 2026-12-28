// components/sports/Issues.jsx
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { inp, oops } from "../library/kit";
import { FormModal, day, useList } from "./kit";
import ReturnHistory from "./ReturnHistory";

const picked = (b) => {
  if (b) return b._id;
  toast.error("Pick a person from the list");
  throw new Error("No borrower");
};
const big = "min-h-[48px] rounded-xl px-4 text-sm font-bold disabled:opacity-60";

export default function Issues() {
  const admin = useAuth().user.role === "admin";
  const [issues, load] = useList("/sports/issues", "issues");
  const [items, loadItems] = useList("/sports/items", "items");
  const [view, setView] = useState("Out");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");
  const [modal, setModal] = useState(null);
  const [history, setHistory] = useState(null);
  const refresh = () => Promise.all([load(), loadItems()]);

  if (!issues) return <p className="text-sm text-slate-500">Loading…</p>;

  const issue = () => setModal({
    title: "Issue items", submit: "Issue out",
    fields: [
      { name: "itemId", label: "Item", options: (items || []).filter((i) => i.inStore > 0)
        .map((i) => [i._id, `${i.name} ${i.size} (${i.inStore} available)`]) },
      { name: "qty", label: "Quantity", type: "number", value: 1, required: true },
      { name: "borrowerType", label: "Given to", options: [["student", "Student"], ["teacher", "Coach / teacher"]] },
      { name: "borrower", label: "Name", type: "borrower" },
      { name: "dueDate", label: "Return by", type: "date", required: true,
        value: new Date().toLocaleDateString("en-CA") },
      { name: "note", label: "Note" },
    ],
    onSubmit: async (v) => API.post("/sports/issues", { ...v, borrowerId: picked(v.borrower) }),
  });
  const giveBack = (i) => setModal({
    title: `Return: ${i.itemName} (${i.outstanding} out)`, submit: "Record",
    fields: [
      { name: "good", label: "Returned in good condition", type: "number", value: i.outstanding },
      { name: "damaged", label: "Damaged (fined)", type: "number", value: 0 },
      { name: "lost", label: "Lost (fined)", type: "number", value: 0 },
      { name: "note", label: "Note" },
    ],
    onSubmit: (v) => API.post(`/sports/issues/${i._id}/return`, v),
  });
  // the usual case: everything came back fine
  const allBack = async (i) => {
    if (!window.confirm(`${i.borrowerName} returned all ${i.outstanding} × ${i.itemName} in good condition?`)) return;
    setBusy(i._id);
    try {
      await API.post(`/sports/issues/${i._id}/return`, { good: i.outstanding, damaged: 0, lost: 0, note: "" });
      toast.success("Returned");
      await refresh();
    } catch (err) {
      oops(err);
    } finally {
      setBusy("");
    }
  };
  const pass = (i) => setModal({
    title: `Pass to learner: ${i.itemName}`,
    fields: [
      { name: "student", label: "Learner", type: "borrower", of: "student" },
      { name: "qty", label: "Quantity", type: "number", value: 1, required: true },
    ],
    onSubmit: async (v) => API.post(`/sports/issues/${i._id}/transfer`,
      { qty: v.qty, studentId: picked(v.student) }),
  });

  const views = {
    Out: issues.filter((i) => i.outstanding > 0),
    Overdue: issues.filter((i) => i.isOverdue),
    Closed: issues.filter((i) => !i.outstanding),
  };
  const shown = views[view].filter((i) =>
    `${i.borrowerName} ${i.itemName}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-3 max-w-3xl">
      <button onClick={issue} className={`${big} w-full bg-brand-orange text-white`}>
        <i className="fa-solid fa-plus mr-2" />Issue items
      </button>
      <div className="grid grid-cols-3 gap-2">
        {Object.keys(views).map((v) => (
          <button key={v} onClick={() => setView(v)} aria-pressed={view === v}
            className={`${big} !px-2 ${view === v ? "bg-brand-dark text-white" : "bg-white border border-slate-300"}`}>
            {v} ({views[v].length})
          </button>
        ))}
      </div>
      <input className={`${inp} !min-h-[48px] !rounded-xl`} placeholder="Search person or item"
        value={q} onChange={(e) => setQ(e.target.value)} />
      {!shown.length && <p className="text-sm text-slate-500">Nothing here.</p>}

      {shown.map((i) => (
        <div key={i._id} className={`rounded-2xl border-2 bg-white p-4 space-y-3 ${
          i.isOverdue ? "border-red-500" : "border-slate-200"}`}>
          <div className="flex justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold">{i.borrowerName}</h3>
              <p className="text-sm font-bold">{i.outstanding || i.qty} × {i.itemName}</p>
              <p className={`text-sm ${i.isOverdue ? "font-bold text-red-700" : "text-slate-500"}`}>
                {i.isOverdue ? "Overdue since" : "Due"} {day(i.dueDate)}
              </p>
            </div>
          </div>
          {i.outstanding > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <button className={`${big} bg-brand-orange text-white`} disabled={busy === i._id} onClick={() => allBack(i)}>
                {busy === i._id ? "Saving…" : "All returned"}
              </button>
              <button className={`${big} border border-slate-300`} disabled={busy === i._id} onClick={() => giveBack(i)}>
                Part, damaged or lost
              </button>
            </div>
          )}
          <p className="text-xs text-slate-500">
            Issued {i.qty} · returned {i.returned} · damaged {i.damaged} · lost {i.lost}
            {i.transferred > 0 && ` · passed on ${i.transferred}`}
          </p>
          <div className="flex flex-wrap gap-2">
            {i.outstanding > 0 && i.borrowerType === "teacher" &&
              <button onClick={() => pass(i)} className={`${big} border border-slate-300`}>Pass to learner</button>}
            {admin && <button onClick={() => setHistory(i)} className="min-h-[44px] text-sm font-bold underline">History</button>}
          </div>
        </div>
      ))}
      {history && <ReturnHistory issue={history} onClose={() => setHistory(null)} onDone={refresh} />}
      {modal && <FormModal {...modal} onClose={() => setModal(null)} onDone={refresh} />}
    </div>
  );
}
