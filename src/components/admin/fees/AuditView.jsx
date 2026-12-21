// src/components/admin/fees/AuditView.jsx
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { useAuth } from "../../../hooks/useAuth";
import { btn, btnO, kes } from "./shared";
import Select from "../../ui/Select";
import AuditTrail from "../AuditTrail";

const EMPTY = { studentId: "", type: "waiver", amount: "", reason: "" };
const input = "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white";

export default function AuditView({ students, onChanged }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [chain, setChain] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [pending, setPending] = useState(null); // { id, approve } awaiting confirmation

  const run = async (action) => {
    try {
      await action();
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong");
    }
  };

  const load = useCallback(
    () =>
      run(async () => {
        const [a, c] = await Promise.all([
          API.get("/fees/adjustments"),
          API.get("/fees/ledger-chain", { timeout: 30000 }),
        ]);
        setItems(a.data.adjustments);
        setChain(c.data);
      }),
    []
  );

  useEffect(() => { load(); }, [load]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      await API.post("/fees/adjustments", form);
      setForm(EMPTY);
      toast.success("Sent for review");
      await load();
    });
  };

  const decide = (id, approve) => {
    setPending(null);
    run(async () => {
      await API.patch(`/fees/adjustments/${id}`, { approve });
      await load();
      onChanged();
    });
  };

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="bg-white border border-slate-200 rounded-xl p-4 grid md:grid-cols-5 gap-2">
        <Select required value={form.studentId} onChange={set("studentId")} className={input}>
          <option value="">Student</option>
          {students.map((s) => <option key={s.id} value={s.id}>{s.admissionNumber} · {s.name}</option>)}
        </Select>
        <Select value={form.type} onChange={set("type")} className={input}>
          <option value="waiver">Waiver (reduce fee)</option>
          <option value="surcharge">Surcharge (add fee)</option>
        </Select>
        <input required type="number" min="1" step="1" value={form.amount} onChange={set("amount")} placeholder="Amount (KES)" className={input} />
        <input required minLength={6} value={form.reason} onChange={set("reason")} placeholder="Reason" className={input} />
        <button className={btnO}>Submit for review</button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {items.length === 0 && <p className="p-4 text-xs text-slate-400">No adjustment requests.</p>}
        {items.map((a) => (
          <div key={a._id} className="p-4 text-xs flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-48">
              <p className="font-bold">
                {a.student?.firstName} {a.student?.lastName} · {a.type} {kes(a.amount)}
              </p>
              <p className="text-slate-500">{a.reason} · requested by {a.requestedBy?.fullName}</p>
            </div>
            {a.status !== "pending" ? (
              <span className="font-semibold capitalize">{a.status} by {a.reviewedBy?.fullName}</span>
            ) : a.requestedBy?._id === user?._id ? (
              <span className="text-slate-400">Awaiting a second person</span>
            ) : pending?.id === a._id ? (
              <>
                <span className="font-semibold">{pending.approve ? "Approve" : "Reject"} {kes(a.amount)}?</span>
                <button onClick={() => decide(a._id, pending.approve)} className={btnO}>Confirm</button>
                <button onClick={() => setPending(null)} className={btn}>Cancel</button>
              </>
            ) : (
              <>
                <button onClick={() => setPending({ id: a._id, approve: true })} className={btnO}>Approve</button>
                <button onClick={() => setPending({ id: a._id, approve: false })} className={btn}>Reject</button>
              </>
            )}
          </div>
        ))}
      </div>

      <h3 className="font-bold text-sm">Fees and arrears history</h3>
      <AuditTrail scope="fees" />

      {chain && (
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex justify-between items-center gap-3 mb-2">
            <p className={`text-xs font-bold ${chain.valid ? "text-emerald-700" : "text-red-600"}`}>
              {chain.valid ? `Ledger verified · ${chain.total} entries` : chain.problem}
            </p>
            <button onClick={load} className={btn}>Re-verify</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-100">
                {chain.blocks.map((b) => (
                  <tr key={b.index}>
                    <td className="py-2 pr-3">#{b.index}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{new Date(b.at).toLocaleString()}</td>
                    <td className="py-2 pr-3 font-semibold">{b.action.replaceAll("_", " ")}</td>
                    <td className="py-2 font-mono text-orange-700">{b.hash.slice(0, 16)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
