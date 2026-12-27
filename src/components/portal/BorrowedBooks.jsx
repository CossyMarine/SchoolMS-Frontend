import { useEffect, useState } from "react";
import API from "../../api/axios";
import { Kpi } from "../teacher/Cards";
import { kes } from "../library/kit";

const date = (d) => new Date(d).toLocaleDateString("en-GB");

export default function BorrowedBooks({ studentId }) {
  const [d, setD] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    API.get(`/library/borrower/student/${studentId}`).then((r) => setD(r.data)).catch(() => setFailed(true));
  }, [studentId]);
  if (failed) return <p className="text-sm text-red-600">Couldn't load library records.</p>;
  if (!d) return <p className="text-sm text-slate-400">Loading…</p>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Kpi label="Books out" value={d.booksOut} />
        <Kpi label="Library balance" value={kes(d.balance)} alert={d.balance > 0} />
        <Kpi label="Clearance" value={d.cleared ? "Cleared" : "Not yet"} alert={!d.cleared} />
      </div>
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
        {d.issues.map((i) => (
          <p key={i._id} className="px-4 py-2 flex justify-between gap-3">
            <span><b>{i.book?.title}</b> {i.copyCode}</span>
            <span className={i.status === "issued" && new Date(i.dueDate) < new Date() ? "text-red-600" : "capitalize"}>
              {i.status === "issued" ? `Due ${date(i.dueDate)}` : i.status}
            </span>
          </p>
        ))}
        {!d.issues.length && <p className="px-4 py-3 text-slate-400">No books borrowed.</p>}
      </div>
      {d.charges.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
          <h4 className="px-4 py-2 font-bold">Library charges (separate from school fees)</h4>
          {d.charges.map((c) => (
            <p key={c._id} className="px-4 py-2 flex justify-between gap-3 capitalize">
              <span>{c.reason} · {c.bookTitle} · {c.status}</span>
              <b>{kes(c.paid)} / {kes(c.amount)}</b>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
