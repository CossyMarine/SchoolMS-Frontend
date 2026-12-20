// src/components/DashboardShell.jsx
import { useState } from "react";

export default function DashboardShell({
  brandLabel,
  navItems,
  activeTab,
  onTabChange,
  userName,
  userSubtitle,
  onLogout,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const initials = (userName || "U").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 antialiased" style={{ fontFamily: "Inter, sans-serif" }}>
      {/* Mobile backdrop: tap outside the sidebar to close it */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 md:hidden print:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 transition-transform md:translate-x-0 print:hidden ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          <div className="px-5 py-5 flex items-center gap-3 border-b border-slate-200">
            <div className="w-9 h-9 rounded-lg bg-orange-500 text-white font-bold flex items-center justify-center">E</div>
            <div>
              <p className="font-bold text-sm leading-none">EduCore Academy</p>
              <span className="text-[11px] text-slate-500">{brandLabel}</span>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 text-sm">
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => {
                  onTabChange(item.key);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium border-l-4 text-left ${
                  activeTab === item.key
                    ? "bg-orange-50 text-orange-600 border-orange-500"
                    : "text-slate-600 border-transparent hover:bg-slate-100"
                }`}
              >
                <i className={`fa-solid ${item.icon} w-5 text-center`} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="p-4 border-t border-slate-200 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-orange-100 text-orange-600 font-bold flex items-center justify-center text-xs">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{userName}</p>
              <p className="text-[11px] text-slate-500 truncate capitalize">{userSubtitle}</p>
            </div>
            <button onClick={onLogout} title="Log out" className="text-slate-400 hover:text-orange-600">
              <i className="fa-solid fa-right-from-bracket" />
            </button>
          </div>
        </div>
      </aside>

      <div className="md:ml-64 print:ml-0 min-h-screen">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 md:px-6 py-3 flex items-center gap-3 print:hidden">
          <button className="md:hidden text-slate-600" onClick={() => setSidebarOpen(true)}>
            <i className="fa-solid fa-bars text-lg" />
          </button>
          <div className="relative flex-1 max-w-md">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
            <input
              placeholder="Search name or admission no..."
              className="w-full pl-9 pr-3 py-2 bg-slate-100 rounded-lg text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-400"
            />
          </div>
          <button
            onClick={() => window.print()}
            className="hidden sm:flex items-center gap-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold px-3 py-2 rounded-lg"
          >
            <i className="fa-solid fa-print text-orange-500" />
            Print
          </button>
        </header>

        <main className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
