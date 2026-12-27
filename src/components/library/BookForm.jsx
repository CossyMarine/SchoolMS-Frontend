import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { Modal, Field, inp, primary, oops } from "./kit";

const TEXT = [["title", "Book title *"], ["author", "Author"], ["isbn", "ISBN (optional)"],
  ["category", "Genre / category"], ["subject", "Subject (optional)"],
  ["publisher", "Publisher (optional)"], ["edition", "Edition (optional)"]];

export default function BookForm({ book, classes, onClose, onCreated }) {
  const [f, setF] = useState(() => ({
    gradeScope: "none", ...book, classes: book?.classes?.map((c) => c._id) || [],
  }));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggle = (id) => setF({ ...f, classes: f.classes.includes(id)
    ? f.classes.filter((x) => x !== id) : [...f.classes, id] });

  const save = async (e) => {
    e.preventDefault();
    if (f.gradeScope === "classes" && !f.classes.length) return toast.error("Pick at least one class");
    setBusy(true);
    const body = { ...f, classes: f.gradeScope === "classes" ? f.classes : [] };
    delete body.totalCopies;
    try {
      if (book) { await API.patch(`/library/books/${book._id}`, body); toast.success("Book updated"); onClose(); }
      else { const r = await API.post("/library/books", body); toast.success("Book registered. Now add stock"); onCreated(r.data.book); }
    } catch (err) { oops(err); }
    setBusy(false);
  };

  return (
    <Modal title={book ? "Edit book" : "Register book"} onClose={onClose}>
      <form onSubmit={save} className="grid sm:grid-cols-2 gap-3">
        {TEXT.map(([k, label]) => (
          <Field key={k} label={label}>
            <input className={inp} required={k === "title"} value={f[k] || ""} onChange={set(k)} />
          </Field>
        ))}
        {!book && (
          <Field label="Code prefix (blank = automatic)">
            <input className={inp} placeholder="MAT-G7" value={f.bookNumber || ""} onChange={set("bookNumber")} />
          </Field>
        )}
        <Field label="Purchase price (KES)">
          <input type="number" min="0" className={inp} value={f.purchasePrice ?? ""} onChange={set("purchasePrice")} />
        </Field>
        <Field label="Replacement cost (KES) *">
          <input type="number" min="0" required className={inp} value={f.replacementCost ?? ""} onChange={set("replacementCost")} />
        </Field>
        <Field label="Applicable to">
          <select className={inp} value={f.gradeScope} onChange={set("gradeScope")}>
            <option value="none">Not grade-specific</option>
            <option value="all">All classes</option>
            <option value="classes">Selected classes</option>
          </select>
        </Field>
        {f.gradeScope === "classes" && (
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            {classes.map((c) => (
              <button type="button" key={c._id} onClick={() => toggle(c._id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  f.classes.includes(c._id) ? "bg-orange-50 border-orange-500 text-orange-700" : "border-slate-300"}`}>
                {c.name}
              </button>
            ))}
          </div>
        )}
        <button disabled={busy} className={`${primary} sm:col-span-2`}>{busy ? "Saving…" : "Save book"}</button>
      </form>
    </Modal>
  );
}
