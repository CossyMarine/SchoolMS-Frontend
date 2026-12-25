// src/components/admin/student/LearnerRecordSummary.jsx — official details on the profile
import { useEffect, useState } from "react";
import API from "../../../api/axios";

const ROWS = [
  ["officialIdentifiers", "upi", "UPI"],
  ["officialIdentifiers", "registrationStatus", "KEMIS registration"],
  ["officialIdentifiers", "verificationStatus", "Verification"],
  ["officialIdentifiers", "birthCertEntryNo", "Birth cert entry no."],
  ["officialIdentifiers", "birthCertSerialNo", "Birth cert serial no."],
  ["officialIdentifiers", "assessmentNo", "Assessment no."],
  ["officialIdentifiers", "kpseaNo", "KPSEA no."],
  ["officialIdentifiers", "kjseaNo", "KJSEA no."],
  ["previousSchool", "name", "Previous school"],
  ["previousSchool", "lastClass", "Previous class"],
];

export default function LearnerRecordSummary({ studentId }) {
  const [records, setRecords] = useState(null);
  const [foreign, setForeign] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setRecords(null);
    setForeign(null);
    setError(false);
    API.get(`/students/${studentId}/records`)
      .then((r) => alive && setRecords(r.data.records))
      .catch(() => alive && setError(true));
    API.get(`/students/${studentId}/foreign`)
      .then((r) => alive && setForeign(r.data.foreign))
      .catch(() => {});
    return () => { alive = false; };
  }, [studentId]);

  if (error) return <p className="mt-5 text-xs text-red-600">Couldn't load official details.</p>;
  if (!records) return null;

  const rows = ROWS
    .map(([group, key, label]) => [label, records[group]?.[key]])
    .filter(([, value]) => value);
  if (foreign?.isForeign) rows.push(["Nationality", foreign.nationality]);

  return (
    <div className="mt-5">
      <p className="text-[11px] font-bold uppercase text-slate-500 mb-1">Official records</p>
      <div className="divide-y divide-slate-100 text-xs">
        {rows.length === 0 && <p className="py-2.5 text-slate-400">Nothing recorded yet</p>}
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2.5">
            <span className="text-slate-500">{label}</span>
            <span className="font-semibold text-right">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
