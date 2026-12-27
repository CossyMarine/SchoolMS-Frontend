import { useEffect, useState } from "react";
import API from "../../api/axios";
import { kes } from "../library/kit";

export default function LibraryAlert({ studentId, onOpen }) {
  const [balance, setBalance] = useState(0);
  useEffect(() => {
    Promise.all(["library", "sports"].map((m) => API.get(`/${m}/borrower/student/${studentId}`)))
      .then((all) => setBalance(all.reduce((t, r) => t + r.data.balance, 0)))
      .catch(() => {});
  }, [studentId]);
  if (balance <= 0) return null;
  return (
    <button onClick={onOpen} className="w-full text-left bg-orange-50 border border-orange-200 rounded-xl p-4 text-sm">
      <b>Fines due: {kes(balance)}</b> · View details
    </button>
  );
}
