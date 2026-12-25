// src/components/admin/student/LearnerRecordFields.jsx
export const emptyRecords = () => ({
  officialIdentifiers: {
    upi: "", legacyNemisNo: "", registrationStatus: "pending", verificationStatus: "unverified",
    birthCertEntryNo: "", birthCertSerialNo: "", assessmentNo: "", kpseaNo: "", kjseaNo: "",
  },
  previousSchool: {
    category: "new", name: "", code: "", location: "", lastClass: "", lastYear: "",
    transferDate: "", transferLetterNo: "", assessmentNotes: "",
  },
});

const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp = "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";

export default function LearnerRecordFields({ value, onChange }) {
  const set = (group, key, v) => onChange({ ...value, [group]: { ...value[group], [key]: v } });

  const field = (group, key, label, type = "text") => (
    <div>
      <label className={lbl}>{label}</label>
      <input type={type} value={value[group][key] || ""} onChange={(e) => set(group, key, e.target.value)} className={inp} />
    </div>
  );

  const select = (group, key, label, options) => (
    <div>
      <label className={lbl}>{label}</label>
      <select value={value[group][key]} onChange={(e) => set(group, key, e.target.value)} className={inp}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  );

  const ids = "officialIdentifiers";
  const prev = "previousSchool";

  return (
    <div className="space-y-4">
      <p className="text-xs font-bold">Birth registration</p>
      <div className="grid grid-cols-2 gap-3">
        {field(ids, "birthCertEntryNo", "Certificate entry no.")}
        {field(ids, "birthCertSerialNo", "Certificate serial no.")}
      </div>

      <p className="text-xs font-bold">KEMIS registration</p>
      <div className="grid grid-cols-2 gap-3">
        {field(ids, "upi", "UPI / learner ID")}
        {field(ids, "legacyNemisNo", "Legacy NEMIS no.")}
        {select(ids, "registrationStatus", "Registration", [
          ["pending", "Pending"], ["registered", "Registered"], ["unavailable", "Unavailable"],
        ])}
        {select(ids, "verificationStatus", "Verification", [["unverified", "Not verified"], ["verified", "Verified"]])}
      </div>

      <p className="text-xs font-bold">KNEC and assessments</p>
      <div className="grid grid-cols-2 gap-3">
        {field(ids, "assessmentNo", "Assessment no.")}
        {field(ids, "kpseaNo", "KPSEA no.")}
        {field(ids, "kjseaNo", "KJSEA no.")}
      </div>

      <p className="text-xs font-bold">Previous school</p>
      {select(prev, "category", "Admission category", [["new", "New / from home or ECDE"], ["transfer", "Transfer"]])}
      {value.previousSchool.category === "transfer" && (
        <div className="grid grid-cols-2 gap-3">
          {field(prev, "name", "School name")}
          {field(prev, "code", "Institution code")}
          {field(prev, "location", "Location")}
          {field(prev, "lastClass", "Last grade / class")}
          {field(prev, "lastYear", "Last year attended")}
          {field(prev, "transferDate", "Transfer date", "date")}
          {field(prev, "transferLetterNo", "Transfer letter ref.")}
          {field(prev, "assessmentNotes", "Previous assessment")}
        </div>
      )}
    </div>
  );
}
