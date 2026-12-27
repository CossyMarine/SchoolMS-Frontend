import { useEffect, useState } from "react";
import API from "../../api/axios";
import BorrowerPicker from "./BorrowerPicker";
import { downloadCSV } from "../../utils/csv";
import { printClearance } from "./print";
import { inp, btn, primary, oops } from "./kit";

export default function Reports() {
  const [f, setF] = useState({ from: "", to: "" });
  const [rows, setRows] = useState([]);
  const [who, setWho] = useState({ list: [], type: "student" });
  useEffect(() => { API.get("/library/report", { params: f }).then((r) => setRows(r.data.rows)).catch(oops); }, [f]);

  const clearance = () => API.get(`/library/borrower/${who.type}/${who.list[0]._id}`)
    .then((r) => printClearance(who.list[0], r.data)).catch(oops);

  return (
    <div className="space-y-4">
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-3">
        <h3 className="text-lg font-bold">Library report</h3>
        <div className="grid grid-cols-2 gap-2">
          {["from", "to"].map((k) => <input key={k} type="date" aria-label={k} className={inp} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />)}
        </div>
        {rows.map(([label, value]) => (
          <p key={label} className="flex justify-between text-sm border-b border-slate-100 py-1"><span>{label}</span><b>{value.toLocaleString("en-KE")}</b></p>
        ))}
        <button className={btn} onClick={() => downloadCSV("library-report.csv", [["Item", "Value"], ...rows])}>Export CSV</button>
      </section>
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-3">
        <h3 className="text-lg font-bold">Clearance</h3>
        <BorrowerPicker single selected={who.list} onChange={(list, type) => setWho({ list, type })} />
        {who.list[0] && <button className={primary} onClick={clearance}>Print clearance</button>}
      </section>
    </div>
  );
}
