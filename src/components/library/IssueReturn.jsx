import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import BorrowerPicker from "./BorrowerPicker";
import { inp, primary, Field, oops } from "./kit";

export default function IssueReturn() {
  const [books, setBooks] = useState([]);
  const [bookId, setBookId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [who, setWho] = useState({ list: [], type: "student" });
  const [codes, setCodes] = useState({});
  const [busy, setBusy] = useState(false);

  const load = () => API.get("/library/books", { params: { available: "1" } })
    .then((r) => setBooks(r.data.books)).catch(oops);
  useEffect(() => { load(); }, []);

  const issue = async () => {
    if (!bookId || !dueDate || !who.list.length) return toast.error("Pick a book, borrowers and a due date");
    const copyCodes = who.list.map((b) => codes[b._id]?.trim().toUpperCase());
    const typed = copyCodes.filter(Boolean).length;
    if (typed && typed !== who.list.length) return toast.error("Enter a code for everyone, or leave all blank");
    setBusy(true);
    try {
      const r = await API.post("/library/issue", { bookId, dueDate, borrowerType: who.type,
        borrowerIds: who.list.map((b) => b._id), ...(typed && { copyCodes }) });
      toast.success(`Issued ${r.data.issues.length} book(s)`);
      setWho({ ...who, list: [] }); setCodes({}); load();
    } catch (err) { oops(err); }
    setBusy(false);
  };

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-4">
      <h3 className="text-lg font-bold">Issue books</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Book">
          <select className={inp} value={bookId} onChange={(e) => setBookId(e.target.value)}>
            <option value="">Select book</option>
            {books.map((b) => <option key={b._id} value={b._id}>{b.title} ({b.availableCopies} available)</option>)}
          </select>
        </Field>
        <Field label="Due date">
          <input type="date" className={inp} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </Field>
      </div>
      <BorrowerPicker selected={who.list} onChange={(list, type) => setWho({ list, type })} />
      {who.list.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs text-slate-500">Scan or type copy codes, or leave blank to assign automatically.</p>
          {who.list.map((b) => (
            <div key={b._id} className="grid grid-cols-2 gap-2 items-center text-sm">
              <span className="truncate">{b.name}</span>
              <input className={inp} placeholder="Copy code" value={codes[b._id] || ""}
                onChange={(e) => setCodes({ ...codes, [b._id]: e.target.value })} />
            </div>
          ))}
        </div>
      )}
      <button className={primary} disabled={busy} onClick={issue}>
        {busy ? "Issuing…" : `Issue to ${who.list.length} selected`}
      </button>
    </section>
  );
}
