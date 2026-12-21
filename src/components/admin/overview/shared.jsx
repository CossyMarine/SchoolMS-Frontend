// src/components/admin/overview/shared.jsx
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";

export const card = "bg-white rounded-xl border border-slate-200";
export const tooltipStyle = { borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 };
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
    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden w-full">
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

const TONES = {
  orange: ["bg-orange-50 text-orange-600", "bg-orange-400"],
  red: ["bg-red-50 text-red-600", "bg-red-500"],
  green: ["bg-emerald-50 text-emerald-600", "bg-emerald-500"],
  blue: ["bg-blue-50 text-blue-600", "bg-blue-500"],
};

export function Kpi({ label, value, hint, icon, tone = "orange", bar }) {
  const [iconCls, barCls] = TONES[tone];
  return (
    <div className={`${card} p-4`}>
      <div className="flex items-start justify-between">
        <p className="text-[11px] font-semibold text-slate-500 uppercase">{label}</p>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm ${iconCls}`}>
          <i className={`fa-solid ${icon}`} />
        </div>
      </div>
      <h3 className="text-2xl font-bold mt-1">{value}</h3>
      {hint && <p className="text-xs text-slate-500 mt-0.5">{hint}</p>}
      {bar !== undefined && <div className="mt-3"><Bar2 pct={bar} color={barCls} /></div>}
    </div>
  );
}

export function ChartCard({ title, sub, className = "", children, empty }) {
  return (
    <div className={`${card} p-5 ${className}`}>
      <h3 className="font-bold text-sm">{title}</h3>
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
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="#fff">
          {data.map((d, i) => <Cell key={d.name} fill={colors[i % colors.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
