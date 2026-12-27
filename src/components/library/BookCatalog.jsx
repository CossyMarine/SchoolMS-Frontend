import { useCallback, useEffect, useState } from "react";
import API from "../../api/axios";
import BookForm from "./BookForm";
import ReceiveStockModal from "./ReceiveStockModal";
import CopiesModal from "./CopiesModal";
import { inp, primary, btn, oops } from "./kit";

const gradeText = (b) => b.gradeScope === "all" ? "All classes"
  : b.gradeScope === "none" ? "Not grade-specific"
  : b.classes?.map((c) => c.name).join(", ") || "—";

export default function BookCatalog() {
  const [books, setBooks] = useState([]);
  const [classes, setClasses] = useState([]);
  const [filter, setFilter] = useState({ search: "", classId: "", available: "" });
  const [modal, setModal] = useState(null); // { type, book }

  const load = useCallback(() =>
    API.get("/library/books", { params: filter }).then((r) => setBooks(r.data.books)).catch(oops), [filter]);

  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [load]);
  useEffect(() => { API.get("/classes").then((r) => setClasses(r.data.classes || [])).catch(() => {}); }, []);

  const set = (k) => (e) => setFilter({ ...filter, [k]: e.target.value });
  const close = () => { setModal(null); load(); };

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-gray-200 space-y-3">
        <div className="flex justify-between items-center gap-3">
          <div>
            <h3 className="text-lg font-bold">Book Catalogue</h3>
            <p className="text-xs text-slate-500">
              {books.length} titles · {books.reduce((s, b) => s + b.availableCopies, 0)} copies available
            </p>
          </div>
          <button className={primary} onClick={() => setModal({ type: "form" })}>
            <i className="fa-solid fa-plus mr-1" /> Register book
          </button>
        </div>
        <div className="grid sm:grid-cols-3 gap-2">
          <input className={inp} placeholder="Title, author, ISBN, subject, genre…" value={filter.search} onChange={set("search")} />
          <select className={inp} value={filter.classId} onChange={set("classId")}>
            <option value="">All classes</option>
            {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
          <select className={inp} value={filter.available} onChange={set("available")}>
            <option value="">Any availability</option>
            <option value="1">Available now</option>
          </select>
        </div>
      </div>

      <div className="divide-y divide-slate-100">
        {books.map((b) => (
          <div key={b._id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">{b.title}</p>
              <p className="text-xs text-slate-500">
                {[b.author, b.category, b.bookNumber, gradeText(b)].filter(Boolean).join(" · ")}
              </p>
            </div>
            <span className={`text-xs font-bold ${b.availableCopies ? "text-green-600" : "text-red-600"}`}>
              {b.availableCopies}/{b.totalCopies} available
            </span>
            <div className="flex gap-2">
              <button className={btn} onClick={() => setModal({ type: "stock", book: b })}>Add stock</button>
              <button className={btn} onClick={() => setModal({ type: "copies", book: b })}>Copies</button>
              <button className={btn} onClick={() => setModal({ type: "form", book: b })}>Edit</button>
            </div>
          </div>
        ))}
        {!books.length && <p className="p-6 text-center text-sm text-slate-400">No books found</p>}
      </div>

      {modal?.type === "form" && (
        <BookForm book={modal.book} classes={classes} onClose={close}
          onCreated={(book) => { load(); setModal({ type: "stock", book }); }} />
      )}
      {modal?.type === "stock" && <ReceiveStockModal book={modal.book} onClose={close} />}
      {modal?.type === "copies" && <CopiesModal book={modal.book} onClose={close} />}
    </section>
  );
}
