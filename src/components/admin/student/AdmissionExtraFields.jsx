// Foreign, medical and document fields for the new admission form
import { useState } from "react";
import { toast } from "react-toastify";
import Select from "../../ui/Select";

const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp = "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";

export const emptyForeign = () => ({
  isForeign: false, countryOfOrigin: "", nationality: "", documentType: "", documentNumber: "",
  permitType: "", permitNumber: "", permitExpiry: "", embassyContact: "",
});

export const DOC_KINDS = [
  ["birth_certificate", "Birth certificate"], ["passport", "Passport"], ["transfer_letter", "Transfer letter"],
  ["report_card", "Report card"], ["assessment", "Assessment"], ["other", "Other"],
];

const FOREIGN = [
  ["countryOfOrigin", "Country of origin *"], ["nationality", "Nationality *"],
  ["documentNumber", "Passport / alien ID no. *"], ["permitType", "Permit or visa type"],
  ["permitNumber", "Permit or visa no."], ["permitExpiry", "Permit expiry", "date"],
  ["embassyContact", "Embassy / home contact"],
];

const MEDICAL = [
  ["conditions", "Medical conditions"], ["allergies", "Allergies"],
  ["emergencyInstructions", "Emergency care instructions"], ["medication", "Medication"],
  ["restrictions", "Health restrictions"], ["emergencyContactName", "Emergency contact name"],
  ["emergencyContactPhone", "Emergency contact phone"],
];

const Fields = ({ list, value, onChange }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    {list.map(([key, label, type = "text"]) => (
      <div key={key}>
        <label className={lbl}>{label}</label>
        <input type={type} value={value[key] || ""} className={inp}
          onChange={(e) => onChange({ ...value, [key]: e.target.value })} />
      </div>
    ))}
  </div>
);

export function ForeignFields({ value, onChange }) {
  const on = !!value.isForeign;
  const expired = value.permitExpiry && new Date(value.permitExpiry) < new Date();

  return (
    <div className="border border-slate-200 rounded-lg p-3 space-y-3">
      <button type="button" role="switch" aria-checked={on} onClick={() => onChange({ ...value, isForeign: !on })}
        className="w-full flex items-center justify-between text-xs font-bold">
        Foreign student
        <span className={`w-9 h-5 rounded-full p-0.5 transition-colors ${on ? "bg-orange-500" : "bg-slate-300"}`}>
          <span className={`block w-4 h-4 rounded-full bg-white transition-transform ${on ? "translate-x-4" : ""}`} />
        </span>
      </button>
      {on && (
        <>
          <div>
            <label className={lbl}>Document type *</label>
            <Select value={value.documentType} className={inp}
              onChange={(e) => onChange({ ...value, documentType: e.target.value })}>
              <option value="">Select…</option>
              <option value="passport">Passport</option>
              <option value="alienId">Alien ID</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <Fields list={FOREIGN} value={value} onChange={onChange} />
          {expired && <p className="text-[11px] text-amber-700">This permit has already expired.</p>}
        </>
      )}
    </div>
  );
}

export function MedicalFields({ value, onChange }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-bold">Medical and emergency care (confidential, not saved in drafts)</p>
      <Fields list={MEDICAL} value={value} onChange={onChange} />
    </div>
  );
}

export function DocumentPicker({ files, onChange }) {
  const [kind, setKind] = useState("birth_certificate");

  const add = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error("File is larger than 5 MB");
    onChange([...files, { kind, file }]);
  };

  return (
    <div className="space-y-2">
      <p className="text-xs font-bold">Supporting documents (PDF, JPG or PNG, up to 5 MB)</p>
      <Select value={kind} onChange={(e) => setKind(e.target.value)} className={inp}>
        {DOC_KINDS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </Select>
      <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={add} className="text-xs" />
      {files.map((f, i) => (
        <div key={i} className="flex gap-2 text-xs border border-slate-200 rounded-lg p-2">
          <span className="flex-1 truncate">{DOC_KINDS.find(([v]) => v === f.kind)?.[1]}: {f.file.name}</span>
          <button type="button" className="text-red-600" onClick={() => onChange(files.filter((_, x) => x !== i))}>
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}
