import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import API from "../api/axios";

export default function WorkAsSwitcher({ current }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  if (user?.role !== "teacher" || !user.extraRoles?.includes("librarian")) return null;
  const go = (to) => {
    if (to === current) return;
    API.post("/library/switch", { to }).catch(() => {});
    navigate(`/${to}`);
  };
  return (
    <div className="flex bg-slate-100 rounded-lg p-1 text-xs font-semibold">
      {["teacher", "librarian"].map((r) => (
        <button key={r} onClick={() => go(r)}
          className={`px-2 py-1.5 rounded-md capitalize ${r === current ? "bg-orange-500 text-white" : "text-slate-500"}`}>
          {r}
        </button>
      ))}
    </div>
  );
}
