import { useEffect, useState } from "react";
import API from "../../api/axios";
import { kes } from "../library/kit";

export default function LibraryAlert({ studentId, onOpen }) {
  const [balance, setBalance] = useState(0);
  useEffect(() => {
    API.get(`/library/borrower/student/${studentId}`).then((r) => setBalance(r.data.balance)).catch(() => {});
  }, [studentId]);
  if (balance <= 0) return null;
  return (
    <button onClick={onOpen} className="w-full text-left bg-orange-50 border border-orange-200 rounded-xl p-4 text-sm">
      <b>Library balance: {kes(balance)}</b> · View details
    </button>
  );
}
