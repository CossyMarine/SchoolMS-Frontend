import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { inp, primary, kes, oops } from "./kit";

const blank = { category: "Repair", amount: "", date: "", description: "", reference: "" };

export default function Expenses() {
  const [list, setList] = useState([]);
  const [f, setF] = useState(blank);
  const load = () => API.get("/library/expenses").then((r) => setList(r.data.expenses)).catch(oops);
  useEffect(() => { load(); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      await API.post("/library/expenses", { ...f, date: f.date || undefined });
      toast.success("Expense recorded"); setF(blank); load();
    } catch (err) { oops(err); }
  };

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-4">
      <h3 className="text-lg font-bold">Expenses · {kes(list.reduce((s, x) => s + x.amount, 0))}</h3>
      <form onSubmit={save} className="grid sm:grid-cols-3 gap-2">
        <select className={inp} value={f.category} onChange={set("category")}>
          {["Repair", "Binding", "Labels", "Stationery", "Transport", "Other"].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input required type="number" min="0" className={inp} placeholder="Amount (KES)" value={f.amount} onChange={set("amount")} />
        <input type="date" className={inp} value={f.date} onChange={set("date")} />
        <input className={inp} placeholder="Description" value={f.description} onChange={set("description")} />
        <input className={inp} placeholder="Receipt no." value={f.reference} onChange={set("reference")} />
        <button className={primary}>Record expense</button>
      </form>
      <div className="divide-y divide-slate-100 text-sm">
        {list.map((x) => (
          <div key={x._id} className="py-2 flex justify-between gap-3">
            <span>{x.category} · {x.description || "—"}
              <small className="block text-slate-500">{new Date(x.date).toLocaleDateString("en-KE")} {x.reference}</small>
            </span>
            <b>{kes(x.amount)}</b>
          </div>
        ))}
      </div>
    </section>
  );
}
