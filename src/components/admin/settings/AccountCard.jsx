import { useAuth } from "../../../hooks/useAuth";

export default function AccountCard({ onPassword }) {
  const { user, logout } = useAuth();
  const name = user?.fullName || "Admin";
  const initials = name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="bg-orange-900 text-white p-5 flex items-center gap-4">
        <div className="w-20 h-20 shrink-0 rounded-full bg-orange-100 text-orange-900 text-2xl font-bold flex items-center justify-center">
          {initials}
        </div>
        <div className="min-w-0">
          <h3 className="text-2xl font-bold leading-tight break-words">{name}</h3>
          <p className="text-sm">School Administrator</p>
          {user?.email && <p className="text-sm break-all"><i className="fa-solid fa-envelope w-5" />{user.email}</p>}
          {user?.phone && <p className="text-sm"><i className="fa-solid fa-phone w-5" />{user.phone}</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 p-3">
        <button onClick={onPassword} className="min-h-[48px] rounded-xl border border-slate-300 text-sm font-semibold hover:bg-slate-50">
          <i className="fa-solid fa-key mr-2" />Change password
        </button>
        <button
          onClick={() => window.confirm("Log out of your account?") && logout()}
          className="min-h-[48px] rounded-xl bg-red-50 text-red-700 text-sm font-semibold hover:bg-red-100"
        >
          <i className="fa-solid fa-right-from-bracket mr-2" />Log out
        </button>
      </div>
    </section>
  );
}
