import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { btn, primary } from "../library/kit";
import { Badge, Empty, FormModal, card, day, useList } from "./kit";
import ReturnHistory from "./ReturnHistory";

const picked = (b) => {
  if (b) return b._id;
  toast.error("Pick a person from the list");
  throw new Error("No borrower");
};

export default function Issues() {
  const admin = useAuth().user.role === "admin";
  const [issues, load] = useList("/sports/issues", "issues");
  const [items, loadItems] = useList("/sports/items", "items");
  const [modal, setModal] = useState(null);
  const [history, setHistory] = useState(null);
  const refresh = () => { load(); loadItems(); };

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
  const pass = (i) => setModal({
    title: `Pass to learner: ${i.itemName}`,
    fields: [
      { name: "student", label: "Learner", type: "borrower", of: "student" },
      { name: "qty", label: "Quantity", type: "number", value: 1, required: true },
    ],
    onSubmit: async (v) => API.post(`/sports/issues/${i._id}/transfer`,
      { qty: v.qty, studentId: picked(v.student) }),
  });

  return (
    <div className="space-y-3">
      <button onClick={issue} className={primary}>+ Issue items</button>
      <Empty list={issues} text="Nothing has been issued yet." />
      {issues?.map((i) => (
        <div key={i._id} className={`${card} flex flex-wrap justify-between gap-2`}>
          <div>
            <b>{i.itemName} × {i.qty}</b>
            <p>{i.borrowerName}</p>
            <p className="text-slate-500">
              Due {day(i.dueDate)} · returned {i.returned} · damaged {i.damaged} · lost {i.lost}
              {i.transferred > 0 && ` · passed on ${i.transferred}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={i.isOverdue ? "red" : i.outstanding ? "amber" : "green"}>
              {i.isOverdue ? "Overdue" : i.outstanding ? `${i.outstanding} out` : "Closed"}
            </Badge>
            {i.outstanding > 0 && <button onClick={() => giveBack(i)} className={btn}>Return</button>}
            {i.outstanding > 0 && i.borrowerType === "teacher" &&
              <button onClick={() => pass(i)} className={btn}>Pass on</button>}
            {admin && <button onClick={() => setHistory(i)} className={btn}>History</button>}
          </div>
        </div>
      ))}
      {history && <ReturnHistory issue={history} onClose={() => setHistory(null)} onDone={refresh} />}
      {modal && <FormModal {...modal} onClose={() => setModal(null)} onDone={refresh} />}
    </div>
  );
}
