// src/components/DashboardShell.jsx
import { Fragment, useState } from "react";
import MedicalCare from "./MedicalCare";

export default function DashboardShell({
  brandLabel,
  navItems,
  activeTab,
  onTabChange,
  userName,
  userSubtitle,
  onLogout,
  headerSlot = null,
  paper = false,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const initials = (userName || "U").split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  const activeLabel = navItems.find((i) => i.key === activeTab)?.label || brandLabel;

  return (
    <div
      className={`min-h-screen text-slate-800 antialiased ${paper ? "bg-white" : "bg-slate-50"}`}
      style={{ fontFamily: paper ? "'Plus Jakarta Sans', sans-serif" : "Inter, sans-serif" }}
    >
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-[#EFE4DA] transition-transform md:translate-x-0 print:hidden ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col h-full">
          <div className="px-5 py-4 flex items-center gap-3 border-b border-[#EFE4DA]">
            {logoFailed ? (
              <div className="w-11 h-11 shrink-0 rounded-lg bg-orange-500 text-white flex items-center justify-center">
                <i className="fa-solid fa-graduation-cap text-sm" />
              </div>
            ) : (
              <img
                src="/logo.png"
                alt="School logo"
                className="w-11 h-11 shrink-0 object-contain"
                onError={() => setLogoFailed(true)}
              />
            )}
            <div>
              <p className="font-extrabold text-sm leading-none">EduCore Academy</p>
              <span className="text-[11px] text-slate-500">{brandLabel}</span>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 text-sm">
            {navItems.map((item, i) => (
              <Fragment key={item.key}>
                {item.group && item.group !== navItems[i - 1]?.group && (
                  <p className="pt-3 px-3 text-xs text-slate-400">{item.group}</p>
                )}
                <button
                  onClick={() => { onTabChange(item.key); setSidebarOpen(false); }}
                  aria-current={activeTab === item.key ? "page" : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left ${
                    activeTab === item.key
                      ? "bg-orange-100 text-orange-800 font-semibold"
                      : "text-slate-600 font-medium hover:bg-slate-100"
                  }`}
                >
                  <i className={`fa-solid ${item.icon} w-5 text-center`} />
                  <span>{item.label}</span>
                </button>
              </Fragment>
            ))}
          </nav>

          {onLogout && (
            <div className="p-4 border-t border-[#EFE4DA] flex items-center gap-3">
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
          )}
        </div>
      </aside>

      <div className="md:ml-64 min-h-screen">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#EFE4DA] px-4 md:px-6 py-3 flex items-center gap-3 print:hidden">
          <button className="md:hidden text-slate-600" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            <i className="fa-solid fa-bars text-lg" />
          </button>
          {headerSlot ?? <h1 className="font-bold text-sm flex-1 truncate">{activeLabel}</h1>}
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
      <MedicalCare />
    </div>
  );
}
