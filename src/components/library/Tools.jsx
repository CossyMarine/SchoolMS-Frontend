import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { inp, primary, oops } from "./kit";

const codesIn = (text) => [...new Set(text.toUpperCase().split(/[\s,]+/).filter(Boolean))];

export default function Tools() {
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);

  const count = () => API.post("/library/stocktake", { codes: codesIn(text) })
    .then((r) => setResult(r.data)).catch(oops);

  const bulkReturn = async () => {
    const codes = codesIn(text);
    if (!codes.length || !window.confirm(`Return ${codes.length} copies in good condition?`)) return;
    try {
      const { data } = await API.get("/library/outstanding");
      const found = data.issues.filter((i) => codes.includes(i.copyCode));
      for (const i of found) await API.patch(`/library/issue/${i._id}/return`, { condition: "good" });
      toast.success(`${found.length} returned, ${codes.length - found.length} not on loan`);
      setText("");
    } catch (err) { oops(err); }
  };

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-3">
      <h3 className="text-lg font-bold">Stocktake and bulk return</h3>
      <textarea rows={8} className={`${inp} font-mono`} placeholder="Scan copy codes here" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex gap-2">
        <button className={primary} onClick={count}>Stocktake (whole library)</button>
        <button className={primary} onClick={bulkReturn}>Return all scanned</button>
      </div>
      {result && ["missing", "unexpected", "unknown"].map((k) => (
        <p key={k} className="text-xs"><b className="capitalize">{k} ({result[k].length}):</b> {result[k].join(", ") || "none"}</p>
      ))}
    </section>
  );
}
