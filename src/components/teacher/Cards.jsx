export function Kpi({ label, value, alert }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <h3 className={`text-xl font-bold ${alert ? "text-red-600" : "text-slate-900"}`}>{value}</h3>
    </div>
  );
}

export function Panel({ title, empty, children }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <h3 className="font-bold text-sm mb-3">{title}</h3>
      <div className="space-y-3 text-xs">
        {children.length ? children : <p className="text-slate-400">{empty}</p>}
      </div>
    </div>
  );
}

export function Chart({ title, className = "", children }) {
  return (
    <div className={`bg-white border border-slate-200 rounded-xl p-5 ${className}`}>
      <h3 className="font-bold text-sm mb-3">{title}</h3>
      <div className="h-56">{children}</div>
    </div>
  );
}
