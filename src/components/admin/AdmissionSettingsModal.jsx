// src/components/admin/AdmissionSettingsModal.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const inp = "w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-orange-500";
const lbl = "block text-[11px] font-bold text-slate-700 uppercase mb-1.5";

export default function AdmissionSettingsModal({ onClose }) {
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    API.get("/school-config")
      .then((res) => {
        const s = res.data.school.admissionSettings || {};
        setSettings({
          genderMode: s.genderMode || "askEachTime",
          schoolMode: s.schoolMode || (s.dormMode && s.dormMode !== "none" ? "both" : "day"),
          dormAssignment: s.dormAssignment || "manual",
        });
      })
      .catch((err) => toast.error(err.response?.data?.message || "Failed to load settings"));
  }, []);

  const save = async (patch) => {
    const before = settings;
    setSettings({ ...settings, ...patch });
    setSaving(true);
    try {
      await API.patch("/school-config", { admissionSettings: patch });
      toast.success("Settings saved");
    } catch (err) {
      setSettings(before);
      toast.error(err.response?.data?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const choice = (key, value, title, hint) => (
    <button
      type="button"
      disabled={saving}
      onClick={() => settings[key] !== value && save({ [key]: value })}
      className={`text-left border rounded-lg px-3 py-2 ${settings[key] === value ? "border-orange-500 bg-orange-50" : "border-slate-200 hover:bg-slate-50"}`}
    >
      <span className="block text-xs font-bold text-slate-800">{title}</span>
      <span className="block text-[10px] text-slate-500">{hint}</span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start mb-5">
          <div>
            <h3 className="text-lg font-bold">Admission settings</h3>
            <p className="text-xs text-slate-500">These decide what the admission form asks.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-black">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        {!settings ? (
          <p className="text-xs text-slate-400 py-8 text-center">Loading…</p>
        ) : (
          <div className="space-y-5">
            <div>
              <span className={lbl}>School type</span>
              <div className="grid grid-cols-3 gap-2">
                {choice("schoolMode", "day", "Day", "No dorms")}
                {choice("schoolMode", "boarding", "Boarding", "All board")}
                {choice("schoolMode", "both", "Both", "Ask each time")}
              </div>
            </div>

            {settings.schoolMode !== "day" && (
              <div>
                <span className={lbl}>Dorm allocation</span>
                <div className="grid grid-cols-2 gap-2">
                  {choice("dormAssignment", "manual", "Manual", "Chosen at admission")}
                  {choice("dormAssignment", "auto", "Automatic", "Least-filled dorm")}
                </div>
              </div>
            )}

            <label className="block">
              <span className={lbl}>Learners admitted</span>
              <select value={settings.genderMode} disabled={saving} onChange={(e) => save({ genderMode: e.target.value })} className={inp}>
                <option value="askEachTime">Boys and girls (ask each time)</option>
                <option value="allMale">Boys only</option>
                <option value="allFemale">Girls only</option>
              </select>
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
