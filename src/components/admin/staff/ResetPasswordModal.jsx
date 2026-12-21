// src/components/admin/staff/ResetPasswordModal.jsx
import { useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";

export default function ResetPasswordModal({ staff, onClose }) {
  const [mode, setMode] = useState("generate"); // generate | custom
  const [custom, setCustom] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null); // { tempPassword? }
  const [copied, setCopied] = useState(false);

  const submit = async () => {
    setError("");
    if (mode === "custom" && custom.length < 8) return setError("Password must be at least 8 characters");
    setSaving(true);
    try {
      const res = await API.post(`/auth/staff/${staff.id}/reset-password`, mode === "custom" ? { password: custom } : {});
      setResult(res.data);
      toast.success("Password reset");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to reset password");
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.tempPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy — select the password and copy it manually");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 border border-slate-200 shadow-xl">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold">Reset password</h3>
            <p className="text-xs text-slate-500">{staff.fullName}</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        {result ? (
          <div className="space-y-4">
            {result.tempPassword ? (
              <>
                <p className="text-xs text-slate-600">Give {staff.fullName.split(" ")[0]} this temporary password. <b>It is shown only once.</b></p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-slate-100 rounded-lg px-3 py-2.5 text-sm font-mono font-bold tracking-wide select-all">
                    {result.tempPassword}
                  </code>
                  <button onClick={copy} className="px-3 py-2.5 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">
                    <i className={`fa-solid ${copied ? "fa-check text-emerald-600" : "fa-copy"} mr-1`} />{copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-600">The password for {staff.fullName} has been updated.</p>
            )}
            <p className="text-[11px] text-slate-400">
              Anyone already signed in stays signed in until their session expires (up to 7 days). To cut off access immediately, deactivate the account.
            </p>
            <div className="flex justify-end">
              <button onClick={onClose} className="px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-lg">Done</button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2">
                <i className="fa-solid fa-circle-exclamation mr-1.5" />{error}
              </div>
            )}

            <label className={`flex gap-3 items-start border rounded-xl p-3 cursor-pointer ${mode === "generate" ? "border-orange-400 bg-orange-50/40" : "border-slate-200"}`}>
              <input type="radio" className="mt-0.5 accent-orange-500" checked={mode === "generate"} onChange={() => setMode("generate")} />
              <span>
                <b className="text-xs block">Generate a temporary password</b>
                <span className="text-[11px] text-slate-500">Recommended. A random password is shown once for you to pass on.</span>
              </span>
            </label>
            <label className={`flex gap-3 items-start border rounded-xl p-3 cursor-pointer ${mode === "custom" ? "border-orange-400 bg-orange-50/40" : "border-slate-200"}`}>
              <input type="radio" className="mt-0.5 accent-orange-500" checked={mode === "custom"} onChange={() => setMode("custom")} />
              <span className="flex-1">
                <b className="text-xs block">Set one myself</b>
                {mode === "custom" && (
                  <input
                    type="text"
                    autoComplete="off"
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    placeholder="At least 8 characters"
                    className={`${inp} mt-2`}
                  />
                )}
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">
                Cancel
              </button>
              <button onClick={submit} disabled={saving} className="px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-lg disabled:opacity-60">
                {saving ? "Resetting…" : "Reset password"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
