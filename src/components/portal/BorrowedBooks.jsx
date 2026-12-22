import { useEffect, useState } from "react";
import API from "../../api/axios";
import { Kpi } from "../teacher/Cards";

const date = (d) => (d ? new Date(d).toLocaleDateString("en-GB") : "—");

export default function BorrowedBooks({ studentId }) {
  const [issues, setIssues] = useState([]);

  useEffect(() => {
    API.get(`/library/borrower/student/${studentId}`)
      .then((res) => setIssues(res.data.issues))
      .catch(() => setIssues([]));
  }, [studentId]);

  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const late = (i) => i.status === "issued" && new Date(i.dueDate) < startOfToday;
  const overdue = issues.filter(late).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Kpi label="Borrowed" value={issues.filter((i) => i.status === "issued").length} />
        <Kpi label="Overdue" value={overdue} alert={overdue > 0} />
      </div>
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>{["Title", "Book no.", "Issued", "Due", "Status"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {issues.map((i) => (
              <tr key={i._id}>
                <td className="px-4 py-2 font-semibold">{i.book?.title}</td>
                <td className="px-4 py-2">{i.book?.bookNumber}</td>
                <td className="px-4 py-2">{date(i.issuedDate)}</td>
                <td className="px-4 py-2">{date(i.dueDate)}</td>
                <td className={`px-4 py-2 font-bold capitalize ${late(i) ? "text-red-600" : "text-slate-700"}`}>
                  {late(i) ? "Overdue" : i.status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!issues.length && <p className="px-4 py-3 text-xs text-slate-400">No books borrowed.</p>}
      </div>
    </div>
  );
}
