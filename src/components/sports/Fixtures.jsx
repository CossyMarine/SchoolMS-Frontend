// components/sports/Fixtures.jsx
import { useState } from "react";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { kes } from "../library/kit";
import { Badge, FormModal, day, useList } from "./kit";

const tone = { pending: "amber", approved: "green", rejected: "red", none: "slate" };
const big = "min-h-[48px] rounded-xl px-4 text-sm font-bold";
const soft = `${big} border border-slate-300 bg-white`;
const main = `${big} bg-brand-orange text-white`;
const localDate = (d) => new Date(d).toLocaleDateString("en-CA");

export default function Fixtures() {
  const admin = useAuth().user.role === "admin";
  const [list, load] = useList("/sports/fixtures", "fixtures");
  const [view, setView] = useState("Coming");
  const [modal, setModal] = useState(null);
  const url = (f) => `/sports/fixtures/${f._id}`;

  if (!list) return <p className="text-sm text-slate-500">Loading…</p>;

  const today = new Date().toLocaleDateString("en-CA");
  const views = {
    Coming: list.filter((f) => f.status !== "cancelled" && localDate(f.date) >= today)
      .sort((a, b) => new Date(a.date) - new Date(b.date)),
    Played: list.filter((f) => f.status !== "cancelled" && localDate(f.date) < today)
      .sort((a, b) => new Date(b.date) - new Date(a.date)),
    Cancelled: list.filter((f) => f.status === "cancelled"),
  };
  // budgets waiting for a decision show in every view they belong to, at the top
  const shown = [...views[view]].sort((a, b) =>
    (b.budget.status === "pending") - (a.budget.status === "pending"));

  const open = (title, fields, onSubmit) => setModal({ title, fields, onSubmit });
  const add = () => open("New fixture", [
    { name: "sport", label: "Sport", required: true },
    { name: "opponent", label: "Opponent / event", required: true },
    { name: "date", label: "Date", type: "date", required: true },
    { name: "venue", label: "Venue" },
    { name: "postToEvents", label: "Post to school events", type: "checkbox" },
    { name: "requestBudget", label: "Send to admin for a budget", type: "checkbox" },
    { name: "estimate", label: "Estimate (KES, optional)", type: "number", show: (v) => v.requestBudget },
    { name: "note", label: "What is it for?", show: (v) => v.requestBudget },
  ], (v) => API.post("/sports/fixtures", v));

  const score = (f) => open("Score / outcome",
    [{ name: "outcome", label: "Outcome", value: f.outcome }], (v) => API.patch(url(f), v));
  const budget = (f) => open(f.budget.status === "approved" ? "Revise budget" : "Approve budget", [
    { name: "amount", label: "Approved amount (KES)", type: "number", required: true, value: f.budget.approved || f.budget.estimate || "" },
    { name: "reason", label: "Comment" },
  ], (v) => API.patch(`${url(f)}/budget`, { ...v, decision: "approve" }));
  const request = (f) => open("Request budget", [
    { name: "estimate", label: "Estimate (KES, optional)", type: "number", value: f.budget.estimate || "" },
    { name: "note", label: "What is it for?", value: f.budget.note || "" },
  ], (v) => API.post(`${url(f)}/budget`, v));
  const spend = (f) => open("Record spend", [
    { name: "amount", label: "Amount (KES)", type: "number", required: true },
    { name: "description", label: "Spent on", required: true },
    { name: "reference", label: "Receipt number" },
  ], (v) => API.post(`${url(f)}/spend`, v));

  return (
    <div className="space-y-3 max-w-3xl">
      <button onClick={add} className={`${main} w-full`}><i className="fa-solid fa-plus mr-2" />New fixture</button>
      <div className="grid grid-cols-3 gap-2">
        {Object.keys(views).map((v) => (
          <button key={v} onClick={() => setView(v)} aria-pressed={view === v}
            className={`${big} ${view === v ? "bg-brand-dark text-white" : "bg-white border border-slate-300"}`}>
            {v} ({views[v].length})
          </button>
        ))}
      </div>
      {!shown.length && <p className="text-sm text-slate-500">Nothing here.</p>}

      {shown.map((f) => {
        const b = f.budget;
        const spent = (b.spent || []).reduce((t, s) => t + s.amount, 0);
        const live = f.status !== "cancelled";
        const needsScore = view === "Played" && !f.outcome;
        return (
          <div key={f._id} className={`rounded-2xl border-2 bg-white p-4 space-y-3 ${
            live && b.status === "pending" ? "border-brand-orange" : "border-slate-200"}`}>
            <div className="flex justify-between gap-2">
              <div>
                <h3 className="text-lg font-extrabold">{f.sport}: {f.opponent}</h3>
                <p className="text-sm text-slate-500">{day(f.date)} · {f.venue || "Venue not set"}</p>
              </div>
              <span className="shrink-0">
                <Badge tone={live ? tone[b.status] : "red"}>
                  {!live ? "Cancelled" : b.status === "none" ? "No budget" : `Budget ${b.status}`}
                </Badge>
              </span>
            </div>
            {f.outcome && <p className="text-xl font-extrabold text-[#D9430F]">{f.outcome}</p>}

            {b.status === "approved" && (
              <div className="space-y-1">
                <p className="text-sm font-bold">{kes(spent)} spent of {kes(b.approved)}</p>
                <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full ${spent > b.approved ? "bg-red-600" : "bg-brand-orange"}`}
                    style={{ width: `${b.approved ? Math.min(100, (spent / b.approved) * 100) : 0}%` }} />
                </div>
              </div>
            )}
            {["pending", "rejected"].includes(b.status) && (
              <p className="text-sm font-bold">Asked for {b.estimate ? kes(b.estimate) : "no set amount"}</p>
            )}

            {live && (
              <div className="grid grid-cols-2 gap-2">
                {needsScore ? <button className={main} onClick={() => score(f)}>Add score</button>
                  : b.status === "approved" ? <button className={main} onClick={() => spend(f)}>Add spend</button>
                  : admin ? <button className={main} onClick={() => budget(f)}>{b.status === "pending" ? "Approve" : "Set budget"}</button>
                  : <button className={main} onClick={() => request(f)}>Request budget</button>}
                {admin && b.status === "pending" ? (
                  <button className={`${soft} text-red-600`} onClick={() => open("Reject budget",
                    [{ name: "reason", label: "Reason", required: true }],
                    (v) => API.patch(`${url(f)}/budget`, { ...v, decision: "reject" }))}>Reject</button>
                ) : !needsScore && <button className={soft} onClick={() => score(f)}>Score</button>}
              </div>
            )}

            <details>
              <summary className="cursor-pointer py-2 text-sm font-bold underline">Details and more</summary>
              <div className="space-y-2 text-sm">
                <p className="text-slate-500">{f.event ? "In school events" : "Not in school events"}</p>
                {(b.note || b.reason) && <p>{[b.note, b.reason].filter(Boolean).join(" · ")}</p>}
                {b.spent?.map((s) => (
                  <p key={s._id} className="text-slate-500">{day(s.at)} · {s.description} · {kes(s.amount)} {s.reference}</p>
                ))}
                {live && (
                  <div className="flex flex-wrap gap-2">
                    {needsScore && b.status === "approved" && <button className={soft} onClick={() => spend(f)}>Add spend</button>}
                    {admin && b.status === "approved" && <button className={soft} onClick={() => budget(f)}>Revise budget</button>}
                    {b.status !== "approved" && <button className={soft} onClick={() => request(f)}>Request budget</button>}
                    {["pending", "rejected"].includes(b.status) && <button className={soft} onClick={() => open(
                      "Continue without a budget?", [],
                      () => API.post(`${url(f)}/budget`, { withdraw: true }))}>Withdraw request</button>}
                    <button className={`${soft} text-red-600`} onClick={() => open("Cancel this fixture?", [],
                      () => API.patch(url(f), { status: "cancelled" }))}>Cancel fixture</button>
                  </div>
                )}
              </div>
            </details>
          </div>
        );
      })}
      {modal && <FormModal {...modal} onClose={() => setModal(null)} onDone={load} />}
    </div>
  );
}
