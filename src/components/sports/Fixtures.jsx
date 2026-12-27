import { useState } from "react";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { btn, primary, kes } from "../library/kit";
import { Badge, Empty, FormModal, card, day, useList } from "./kit";

const tone = { pending: "amber", approved: "green", rejected: "red", none: "slate" };

export default function Fixtures() {
  const admin = useAuth().user.role === "admin";
  const [list, load] = useList("/sports/fixtures", "fixtures");
  const [modal, setModal] = useState(null);
  const url = (f) => `/sports/fixtures/${f._id}`;
  const fixtures = list && [...list].sort((a, b) =>
    (b.budget.status === "pending") - (a.budget.status === "pending"));

  const add = () => setModal({
    title: "New fixture",
    fields: [
      { name: "sport", label: "Sport", required: true },
      { name: "opponent", label: "Opponent / event", required: true },
      { name: "date", label: "Date", type: "date", required: true },
      { name: "venue", label: "Venue" },
      { name: "postToEvents", label: "Post to school events", type: "checkbox" },
      { name: "requestBudget", label: "Send to admin for a budget", type: "checkbox" },
      { name: "estimate", label: "Estimate (KES, optional)", type: "number", show: (v) => v.requestBudget },
      { name: "note", label: "What is it for?", show: (v) => v.requestBudget },
    ],
    onSubmit: (v) => API.post("/sports/fixtures", v),
  });
  const open = (title, fields, onSubmit) => setModal({ title, fields, onSubmit });

  return (
    <div className="space-y-3">
      <button onClick={add} className={primary}>+ New fixture</button>
      <Empty list={fixtures} text="No fixtures yet." />
      {fixtures?.map((f) => {
        const b = f.budget;
        const spent = (b.spent || []).reduce((t, s) => t + s.amount, 0);
        const live = f.status !== "cancelled";
        return (
          <div key={f._id} className={`${card} space-y-2`}>
            <div className="flex justify-between gap-2">
              <b>{f.sport}: {f.opponent}</b>
              <Badge tone={live ? tone[b.status] : "red"}>
                {!live ? "Cancelled" : b.status === "none" ? "No budget" : `Budget ${b.status}`}
              </Badge>
            </div>
            <p className="text-slate-500">
              {day(f.date)} · {f.venue || "Venue not set"} · {f.event ? "In school events" : "Not in events"}
            </p>
            {f.outcome && <p className="font-bold text-orange-700">{f.outcome}</p>}
            {b.status !== "none" && (
              <p>
                Estimate {b.estimate ? kes(b.estimate) : "not given"}
                {b.status === "approved" && <> · Approved <b>{kes(b.approved)}</b> · Spent <b className={spent > b.approved ? "text-red-600" : ""}>{kes(spent)}</b></>}
                {b.note && ` · ${b.note}`}{b.reason && ` · ${b.reason}`}
              </p>
            )}
            {b.spent?.map((s) => (
              <p key={s._id} className="text-slate-500">{day(s.at)} · {s.description} · {kes(s.amount)} {s.reference}</p>
            ))}
            {live && (
              <div className="flex flex-wrap gap-2">
                <button className={btn} onClick={() => open("Score / outcome",
                  [{ name: "outcome", label: "Outcome", value: f.outcome }],
                  (v) => API.patch(url(f), v))}>Score</button>

                {b.status !== "approved" && <button className={btn} onClick={() => open("Request budget",
                  [{ name: "estimate", label: "Estimate (KES, optional)", type: "number", value: b.estimate || "" },
                    { name: "note", label: "What is it for?", value: b.note || "" }],
                  (v) => API.post(`${url(f)}/budget`, v))}>Request budget</button>}

                {["pending", "rejected"].includes(b.status) && <button className={btn} onClick={() => open(
                  "Continue without a budget?", [],
                  () => API.post(`${url(f)}/budget`, { withdraw: true }))}>Withdraw request</button>}

                {admin && <button className={primary} onClick={() => open(
                  b.status === "approved" ? "Revise budget" : "Approve budget",
                  [{ name: "amount", label: "Approved amount (KES)", type: "number", required: true, value: b.approved || b.estimate || "" },
                    { name: "reason", label: "Comment" }],
                  (v) => API.patch(`${url(f)}/budget`, { ...v, decision: "approve" }))}>
                  {b.status === "approved" ? "Revise" : b.status === "pending" ? "Approve" : "Set budget"}
                </button>}

                {admin && b.status === "pending" && <button className={btn} onClick={() => open("Reject budget",
                  [{ name: "reason", label: "Reason", required: true }],
                  (v) => API.patch(`${url(f)}/budget`, { ...v, decision: "reject" }))}>Reject</button>}

                {b.status === "approved" && <button className={btn} onClick={() => open("Record spend",
                  [{ name: "amount", label: "Amount (KES)", type: "number", required: true },
                    { name: "description", label: "Spent on", required: true },
                    { name: "reference", label: "Receipt number" }],
                  (v) => API.post(`${url(f)}/spend`, v))}>Add spend</button>}

                <button className={`${btn} text-red-600`} onClick={() => open("Cancel this fixture?", [],
                  () => API.patch(url(f), { status: "cancelled" }))}>Cancel</button>
              </div>
            )}
          </div>
        );
      })}
      {modal && <FormModal {...modal} onClose={() => setModal(null)} onDone={load} />}
    </div>
  );
}
