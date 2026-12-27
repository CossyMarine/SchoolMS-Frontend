import { useEffect, useState } from "react";
import API from "../../api/axios";
import { Kpi } from "../teacher/Cards";
import { kes } from "../library/kit";
import { card, day } from "../sports/kit";
import BorrowedBooks from "./BorrowedBooks";

export default function BorrowsFines({ studentId }) {
  const [d, setD] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    Promise.all(["library", "sports"].map((m) => API.get(`/${m}/borrower/student/${studentId}`)))
      .then(([library, sports]) => setD({ library: library.data, sports: sports.data }))
      .catch(() => setFailed(true));
  }, [studentId]);
  if (failed) return <p className="text-sm text-red-600">Couldn't load borrowing records.</p>;
  if (!d) return <p className="text-sm text-slate-400">Loading…</p>;

  const { library, sports } = d;
  const total = library.balance + sports.balance;
  const cleared = library.cleared && sports.cleared;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Kpi label="Total fines due" value={kes(total)} alert={total > 0} />
        <Kpi label="Clearance" value={cleared ? "Cleared" : "Not yet"} alert={!cleared} />
      </div>
      <h3 className="font-bold text-sm">Sports</h3>
      {!sports.issues.length && <p className="text-xs text-slate-400">No sports items borrowed.</p>}
      {sports.issues.map((i) => (
        <p key={i._id} className={`${card} flex justify-between gap-3`}>
          <span><b>{i.itemName}</b> × {i.qty}</span>
          <span>{i.outstanding ? `${i.outstanding} due ${day(i.dueDate)}` : "Closed"}</span>
        </p>
      ))}
      {sports.charges.map((c) => (
        <p key={c._id} className={`${card} flex justify-between gap-3 capitalize`}>
          <span>{c.reason} · {c.units} × {c.itemName} · {c.status}</span>
          <b className={c.balance ? "text-red-600" : ""}>{kes(c.balance)}</b>
        </p>
      ))}
      <h3 className="font-bold text-sm">Library</h3>
      <BorrowedBooks studentId={studentId} />
    </div>
  );
}
