import { toast } from "react-toastify";

export const inp = "w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-orange-500";
export const primary = "px-4 py-2 rounded-lg text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-50";
export const btn = "px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 hover:bg-slate-50";
export const kes = (n) => `KES ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
export const oops = (err) => toast.error(err.response?.data?.message || "Something went wrong");

export const Field = ({ label, children }) => (
  <label className="block text-xs font-semibold text-slate-600 space-y-1">
    <span>{label}</span>{children}
  </label>
);

export const Modal = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
    <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-xl">
      <div className="flex justify-between items-center px-5 py-3 border-b border-[#EFE4DA]">
        <h3 className="font-bold text-sm truncate">{title}</h3>
        <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-orange-600">
          <i className="fa-solid fa-xmark" />
        </button>
      </div>
      <div className="p-5 overflow-y-auto">{children}</div>
    </div>
  </div>
);
