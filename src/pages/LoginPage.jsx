// src/pages/LoginPage.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import API from "../api/axios";
import { routeForUser } from "../utils/routeForUser";

const field =
  "w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-12 text-base text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-orange-100";
const icon = "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400";

export default function LoginPage({ onAuthed }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [school, setSchool] = useState({});
  const navigate = useNavigate();

  useEffect(() => {
    API.get("/public/school-info")
      .then((res) => setSchool(res.data))
      .catch(() => {});
  }, []);

  const name = school.name || "EduCore Academy";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await API.post("/auth/login", { identifier, password });
      await onAuthed();
      navigate(routeForUser(res.data.user), { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-white lg:grid lg:grid-cols-[1.2fr_1fr]"
      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
    >
      {/* Administration block */}
      <section
        className="relative h-72 bg-[#14213D] bg-cover bg-center lg:h-auto lg:min-h-screen"
        style={{ backgroundImage: "url('/photo.png')" }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-[#14213D]/95 via-[#14213D]/35 to-transparent" />

        <div className="absolute inset-x-6 bottom-14 text-white lg:bottom-16 lg:left-14 lg:right-28">
          <h1 className="text-3xl font-extrabold leading-tight lg:text-5xl">{name}</h1>
          {school.motto && <p className="mt-2 text-sm text-white/85 lg:text-lg">{school.motto}</p>}
          <div className="mt-5 hidden flex-wrap gap-x-8 gap-y-2 text-sm text-white/85 lg:flex">
            {school.address && (
              <span><i className="fa-solid fa-location-dot mr-2 text-amber-400" />{school.address}</span>
            )}
            {school.phone && (
              <span><i className="fa-solid fa-phone mr-2 text-amber-400" />{school.phone}</span>
            )}
          </div>
        </div>

        {/* wave edge: bottom on phones, right side on desktop */}
        <svg className="absolute -bottom-px left-0 h-10 w-full lg:hidden" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#fff" d="M0 18C70 42 130 40 205 22S330-2 400 16V40H0Z" />
        </svg>
        <svg className="absolute -right-px top-0 hidden h-full w-24 lg:block" viewBox="0 0 100 800" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#FBBF24" d="M65 0C10 140 95 260 45 400S0 660 55 800H100V0Z" />
          <path fill="#fff" d="M85 0C35 140 115 260 68 400S25 660 80 800H100V0Z" />
        </svg>
      </section>

      {/* Sign in */}
      <main className="relative flex flex-col items-center justify-center overflow-hidden px-6 pb-44 pt-6 lg:min-h-screen lg:pt-10">
        <div className="relative z-10 w-full max-w-sm">
          <img
            src="/logo.png"
            alt={`${name} logo`}
            className="mb-5 h-20 w-20 object-contain"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
          <h2 className="text-2xl font-extrabold text-[#14213D]">Sign in to your portal</h2>
          <p className="mt-1 text-sm text-slate-500">
            Students and parents, use the student's full name and admission number.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                Name, email, phone or staff ID
              </span>
              <span className="relative block">
                <i className={`fa-solid fa-user ${icon}`} />
                <input
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. Amina Otieno"
                  className={field}
                />
              </span>
            </label>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Password or admission number
              </label>
              <div className="relative">
                <i className={`fa-solid fa-lock ${icon}`} />
                <input
                  id="password"
                  required
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter it here"
                  className={field}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 h-10 w-10 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <i className={`fa-solid ${show ? "fa-eye-slash" : "fa-eye"}`} />
                </button>
              </div>
            </div>

            <div className="text-right">
              <Link to="/forgot-password" className="text-sm font-semibold text-orange-600 hover:underline">
                Staff: forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-orange-600 py-3.5 text-base font-bold text-white hover:bg-orange-700 focus:outline-none focus:ring-4 focus:ring-orange-200 disabled:opacity-60"
            >
              <i className={`fa-solid mr-2 ${loading ? "fa-circle-notch fa-spin" : "fa-right-to-bracket"}`} />
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>

        {/* colour waves */}
        <svg className="absolute bottom-0 left-0 h-36 w-full" viewBox="0 0 400 140" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#FDE68A" d="M0 60C80 10 160 100 250 65S360 20 400 45V140H0Z" />
          <path fill="#EA580C" d="M0 90C90 50 150 130 250 100S350 60 400 80V140H0Z" />
          <path fill="#14213D" d="M0 120C100 90 170 145 270 122S370 100 400 112V140H0Z" />
        </svg>
      </main>
    </div>
  );
}
