// Placeholders: replace with the school's real details, then remove the warning.
const DETAILS = [
  ["M-Pesa Paybill", "XXXXXX"],
  ["Bank account", "XXXXXX"],
];

export default function PayInstructions({ admissionNumber }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <h3 className="font-bold text-sm mb-2">How to pay</h3>
      <p className="text-xs font-bold text-red-600 mb-3">Sample only. Do not send money to these details.</p>
      <div className="grid sm:grid-cols-3 gap-3 text-xs">
        {[...DETAILS, ["Account / reference", admissionNumber]].map(([label, value]) => (
          <div key={label} className="bg-slate-50 rounded-lg p-3">
            <p className="text-slate-500">{label}</p>
            <p className="font-bold">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
