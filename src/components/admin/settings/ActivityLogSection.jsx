// src/components/admin/settings/ActivityLogSection.jsx
import AuditTrail from "../AuditTrail";

export default function ActivityLogSection() {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-bold text-sm">Activity log</h3>
        <p className="text-xs text-slate-500">Who did what, newest first.</p>
      </div>
      <AuditTrail />
    </div>
  );
}
