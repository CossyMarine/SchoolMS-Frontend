// components/sports/SportsOverview.jsx — what needs the admin first
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { kes, oops } from "../library/kit";
import { FormModal, day, useList } from "./kit";

const big = "min-h-[48px] rounded-xl px-4 font-bold disabled:opacity-60";

const Section = ({ title, children }) => (
  <section className="space-y-2">
    <h2 className="text-base font-extrabold text-brand-dark">{title}</h2>
    {children}
  </section>
);

function BudgetCard({ fixture, onDone, onReject }) {
  const b = fixture.budget;
  const [amount, setAmount] = useState(b.estimate || "");
  const [busy, setBusy] = useState(false);

  const approve = async () => {
    if (!(Number(amount) > 0)) return toast.error("Enter the amount to approve");
    if (!window.confirm(`Approve ${kes(amount)} for ${fixture.sport}: ${fixture.opponent}?`)) return;
    setBusy(true);
    try {
      await API.patch(`/sports/fixtures/${fixture._id}/budget`, { amount, reason: "", decision: "approve" });
      toast.success("Budget approved");
      await onDone();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#D9430F] p-4 text-white space-y-3">
      <div>
        <p className="text-sm font-bold">Budget waiting · {day(fixture.date)}</p>
        <h3 className="text-2xl font-extrabold">{fixture.sport}: {fixture.opponent}</h3>
        {b.note && <p className="text-sm">{b.note}</p>}
      </div>
      <label className="block text-sm font-bold">
        {b.estimate ? `Asked for ${kes(b.estimate)}` : "No estimate given"}
        <input type="number" min="0" inputMode="decimal" value={amount} placeholder="Amount (KES)"
          onChange={(e) => setAmount(e.target.value)}
          className="mt-1 w-full min-h-[52px] rounded-xl bg-white px-4 text-2xl font-extrabold text-brand-dark" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button className={`${big} bg-white text-brand-dark`} disabled={busy} onClick={approve}>
          {busy ? "Saving…" : "Approve"}
        </button>
        <button className={`${big} border-2 border-white`} disabled={busy} onClick={() => onReject(fixture)}>
          Reject
        </button>
      </div>
    </div>
  );
}

export default function SportsOverview({ open }) {
  const [fixtures, loadFixtures] = useList("/sports/fixtures", "fixtures");
  const [issues] = useList("/sports/issues", "issues");
  const [charges] = useList("/sports/charges", "charges");
  const [rejecting, setRejecting] = useState(null);

  if (!fixtures || !issues || !charges) return <p className="text-sm text-slate-500">Loading…</p>;

  const today = new Date().toLocaleDateString("en-CA");
  const live = fixtures.filter((f) => f.status !== "cancelled");
  const pending = live.filter((f) => f.budget.status === "pending");
  const upcoming = live
    .filter((f) => new Date(f.date).toLocaleDateString("en-CA") >= today)
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 3);
  const overdue = issues.filter((i) => i.isOverdue);
  const out = issues.reduce((t, i) => t + i.outstanding, 0);
  const owed = charges.reduce((t, c) => t + c.balance, 0);

  const stats = [
    ["Items out", out, "issues"],
    ["Overdue returns", overdue.length, "issues", overdue.length > 0],
    ["Unpaid fines", kes(owed), "fines", owed > 0],
    ["Budgets waiting", pending.length, "fixtures"],
  ];

  return (
    <div className="space-y-5 max-w-3xl">
      {pending.map((f) => (
        <BudgetCard key={f._id} fixture={f} onDone={loadFixtures} onReject={setRejecting} />
      ))}

      <div className="grid grid-cols-2 gap-2">
        {stats.map(([label, value, view, alert]) => (
          <button key={label} onClick={() => open(view)}
            className={`min-h-[96px] rounded-2xl border-2 p-3 text-left ${
              alert ? "border-red-500 bg-red-50 text-red-800" : "border-slate-200 bg-white text-brand-dark"}`}>
            <span className="block text-sm font-bold">{label}</span>
            <span className="block text-2xl font-extrabold">{value}</span>
          </button>
        ))}
      </div>

      <Section title="Coming fixtures">
        {!upcoming.length && <p className="text-sm text-slate-500">No fixtures coming up.</p>}
        {upcoming.map((f) => (
          <button key={f._id} onClick={() => open("fixtures")}
            className="w-full min-h-[64px] flex justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left">
            <span>
              <span className="block font-bold">{f.sport}: {f.opponent}</span>
              <span className="block text-sm text-slate-500">{f.venue || "Venue not set"}</span>
            </span>
            <span className="shrink-0 text-sm font-bold text-[#D9430F]">{day(f.date)}</span>
          </button>
        ))}
        <button className={`${big} w-full bg-brand-dark text-white`} onClick={() => open("fixtures")}>
          <i className="fa-solid fa-plus mr-2" />Add or manage fixtures
        </button>
      </Section>

      {overdue.length > 0 && (
        <Section title="Not returned on time">
          {overdue.slice(0, 5).map((i) => (
            <button key={i._id} onClick={() => open("issues")}
              className="w-full min-h-[64px] flex justify-between gap-3 rounded-2xl border border-red-300 bg-white p-4 text-left">
              <span>
                <span className="block font-bold">{i.borrowerName}</span>
                <span className="block text-sm text-slate-500">{i.outstanding} × {i.itemName}</span>
              </span>
              <span className="shrink-0 text-sm font-bold text-red-700">Due {day(i.dueDate)}</span>
            </button>
          ))}
        </Section>
      )}

      {rejecting && (
        <FormModal title={`Reject budget: ${rejecting.opponent}`} submit="Reject"
          fields={[{ name: "reason", label: "Reason", required: true }]}
          onSubmit={(v) => API.patch(`/sports/fixtures/${rejecting._id}/budget`, { ...v, decision: "reject" })}
          onClose={() => setRejecting(null)} onDone={loadFixtures} />
      )}
    </div>
  );
}
