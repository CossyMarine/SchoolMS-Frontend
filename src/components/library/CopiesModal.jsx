import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, inp, primary, btn, oops } from "./kit";

const TONE = { available: "bg-green-50 text-green-700", issued: "bg-amber-50 text-amber-700",
  lost: "bg-red-50 text-red-700", stolen: "bg-red-50 text-red-700" };
const date = (d) => new Date(d).toLocaleDateString("en-KE");

export default function CopiesModal({ book, onClose }) {
  const [copies, setCopies] = useState([]);
  const [open, setOpen] = useState(null); // history of one copy
  const [status, setStatus] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(() =>
    API.get(`/library/books/${book._id}/copies`).then((r) => setCopies(r.data.copies)).catch(oops), [book._id]);
  useEffect(() => { load(); }, [load]);

  const view = (id) => API.get(`/library/copies/${id}`)
    .then((r) => { setOpen(r.data); setStatus(""); setNote(""); }).catch(oops);

  const update = async () => {
    if (!status || !note.trim()) return toast.error("Pick a status and give a reason");
    try {
      const r = await API.patch(`/library/copies/${open.copy._id}`, { status, note });
      toast.success("Copy updated");
      if (r.data.openCharges.length) toast.info("This copy has an unpaid charge. Review it");
      setOpen(null); load();
    } catch (err) { oops(err); }
  };

  return (
    <Modal title={open ? open.copy.code : `Copies: ${book.title}`} onClose={onClose}>
      {!open ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {copies.map((c) => (
            <button key={c._id} onClick={() => view(c._id)} className={`rounded-lg p-2 text-left text-xs ${TONE[c.status] || "bg-slate-100"}`}>
              <b className="block font-mono">{c.code}</b>
              <span className="capitalize">{c.status}</span>
            </button>
          ))}
          {!copies.length && <p className="col-span-full text-sm text-slate-400">No copies yet</p>}
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          <button className={btn} onClick={() => setOpen(null)}>← All copies</button>
          <p className="capitalize">{open.copy.status} · {open.copy.condition} condition</p>
          {open.copy.status !== "issued" && (
            <div className="grid sm:grid-cols-3 gap-2">
              <select className={inp} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Change status…</option>
                {["available", "damaged", "repair", "lost", "stolen", "retired"].map((s) => <option key={s}>{s}</option>)}
              </select>
              <input className={inp} placeholder="Reason" value={note} onChange={(e) => setNote(e.target.value)} />
              <button className={primary} onClick={update}>Save</button>
            </div>
          )}
          <h4 className="font-bold uppercase text-slate-500">History</h4>
          <ul className="divide-y divide-slate-100">
            {open.logs.map((l) => (
              <li key={l._id} className="py-2">
                <b>{l.action.replace("LIBRARY_", "").replaceAll("_", " ")}</b> · {l.actorName} · {date(l.createdAt)}
                {(l.details?.reason || l.details?.note) && <p className="text-slate-500">{l.details.reason || l.details.note}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
