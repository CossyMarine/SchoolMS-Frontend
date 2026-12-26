// src/components/admin/fees/shared.jsx
export const card = "bg-white rounded-xl border border-slate-200";
export const btn =
  "text-xs font-semibold px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed";
export const btnO =
  "text-xs font-semibold px-3 py-2 rounded-lg border border-orange-500 bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-40 disabled:cursor-not-allowed";
export const inp =
  "w-full text-xs px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-normal text-slate-900 focus:outline-none focus:border-orange-500";
export const lbl = "block text-[11px] font-semibold text-slate-500";

export const kes = (n) => `KES ${Math.round(n || 0).toLocaleString("en-KE")}`;
export const METHOD_LABEL = { mpesa: "M-Pesa", cash: "Cash", bank: "Bank", cheque: "Cheque", other: "Other", sponsor: "Sponsor", bursary: "Bursary", scholarship: "Scholarship" };
export const errMsg = (err, fallback) => err?.response?.data?.message || fallback;

export const localISO = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const todayISO = () => localISO(new Date());
export const dateOnly = (d) => (d ? String(d).slice(0, 10) : "");

// Running balance after each completed payment (reversed ones show no balance).
export function withBalances(billed, payments) {
  const asc = [...payments].sort(
    (a, b) => new Date(a.date) - new Date(b.date) || String(a.receiptNumber).localeCompare(String(b.receiptNumber))
  );
  let paid = 0;
  return asc.map((p) => {
    if (p.status !== "reversed") paid += p.amount;
    return { ...p, balanceAfter: p.status === "reversed" ? null : Math.max(0, billed - paid) };
  });
}

export function Field({ label, className = "", children }) {
  return (
    <label className={`${lbl} ${className}`}>
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function Modal({ title, subtitle, onClose, wide = false, z = "z-50", children }) {
  return (
    <div
      className={`fixed inset-0 ${z} bg-slate-900/50 flex items-start justify-center p-4 overflow-y-auto print:hidden`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`bg-white rounded-xl w-full ${wide ? "max-w-3xl" : "max-w-md"} mt-8 shadow-xl`}>
        <div className="flex items-start justify-between px-5 pt-5">
          <div>
            <h3 className="font-bold text-base">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Close">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
        <div className="p-5 space-y-3 text-xs">{children}</div>
      </div>
    </div>
  );
}

export function Stat({ label, value, red }) {
  return (
    <div className={`${card} p-3`}>
      <p className="text-[10px] font-semibold text-slate-500 uppercase">{label}</p>
      <p className={`text-lg font-bold ${red ? "text-red-600" : ""}`}>{value}</p>
    </div>
  );
}

export function Badge({ children, tone = "bg-blue-50 text-blue-700" }) {
  return <span className={`px-2 py-0.5 rounded-full ${tone}`}>{children}</span>;
}
