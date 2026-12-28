import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import API from "../api/axios";
import { routeForUser } from "../utils/routeForUser";

// which module records a switch into or out of each extra dashboard
const SWITCH_LOGS = { kitchen: "/kitchen/switch", sports: "/sports/switch", librarian: "/library/switch", gate: "/gate/switch", secretary: "/secretary/switch" };

export default function WorkAsSwitcher({ current }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const extras = user?.extraRoles || [];
  if (!extras.length) return null;

  const roles = [...new Set([user.role, ...extras])];
  const go = (to) => {
    if (to === current) return;
    const url = SWITCH_LOGS[extras.includes(to) ? to : current];
    if (url) API.post(url, { to }).catch(() => {});
    navigate(to === user.role ? routeForUser(user) : `/${to}`);
  };
  return (
    <div className="flex bg-slate-100 rounded-lg p-1 text-xs font-semibold overflow-x-auto">
      {roles.map((r) => (
        <button key={r} onClick={() => go(r)}
          className={`px-2 py-1.5 rounded-md capitalize ${r === current ? "bg-orange-500 text-white" : "text-slate-500"}`}>
          {r === "moderator" ? user.moderatorTitle || "Staff" : r}
        </button>
      ))}
    </div>
  );
}
