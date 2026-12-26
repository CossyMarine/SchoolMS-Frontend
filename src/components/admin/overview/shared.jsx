import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";

export const card = "bg-white/95 rounded-2xl border border-[#EFE4DA] shadow-[0_8px_24px_-14px_rgba(194,65,12,0.18)]";
export const tooltipStyle = { borderRadius: 8, border: "1px solid #EFE4DA", fontSize: 12 };
export const kes = (n) => `KES ${Math.round(n || 0).toLocaleString()}`;
export const compact = (n) => {
  n = Math.round(n || 0);
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
  return String(n);
};
export const gradeOf = (m) => (m >= 80 ? "A" : m >= 70 ? "B" : m >= 60 ? "C" : m >= 50 ? "D" : "E");
export const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} hr ago`;
  return `${Math.round(m / 1440)} d ago`;
};
export const humanize = (code = "") => {
  const s = code.replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function Bar2({ pct, color = "bg-orange-500" }) {
  return (
    <div className="h-1.5 bg-orange-50 rounded-full overflow-hidden w-full">
      <div className={`h-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

export function RateBar({ pct, color }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1"><Bar2 pct={pct} color={color} /></div>
      <span className="w-9 text-right font-semibold">{pct}%</span>
    </div>
  );
}

export function Kpi({ label, value, hint, icon }) {
  return (
    <div className={`${card} p-5`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-stone-400 uppercase tracking-wider">{label}</p>
        <i className={`fa-solid ${icon} text-orange-600 text-sm`} />
      </div>
      <p className="text-2xl lg:text-3xl font-extrabold tracking-tight mt-2">{value}</p>
      <p className="text-xs font-semibold text-orange-700 mt-1">{hint}</p>
    </div>
  );
}

export function ChartCard({ title, sub, className = "", children, empty }) {
  return (
    <div className={`${card} p-5 ${className}`}>
      <h3 className="font-extrabold text-sm">{title}</h3>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
      <div className="h-56 mt-3">
        {empty ? (
          <p className="text-xs text-slate-400 flex items-center justify-center h-full text-center px-6">{empty}</p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

export function Donut({ data, colors }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="85%" paddingAngle={2} cornerRadius={6} stroke="#fff">
          {data.map((d, i) => <Cell key={d.name} fill={colors[i % colors.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
