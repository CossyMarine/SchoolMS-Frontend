// src/components/admin/student/LearnerExtrasModal.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";

const inp = "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white";
const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const btn = "px-4 py-2 text-xs font-bold bg-orange-500 text-white rounded-lg disabled:opacity-60";
const message = (err) => toast.error(err.response?.data?.message || "Something went wrong");

const KINDS = [
  ["birth_certificate", "Birth certificate"], ["passport", "Passport"], ["transfer_letter", "Transfer letter"],
  ["report_card", "Report card"], ["assessment", "Assessment"], ["other", "Other"],
];
const MEDICAL = [
  ["conditions", "Medical conditions"], ["allergies", "Allergies"], ["emergencyInstructions", "Emergency care instructions"],
  ["medication", "Medication"], ["restrictions", "Health restrictions"],
  ["emergencyContactName", "Emergency contact name"], ["emergencyContactPhone", "Emergency contact phone"],
];
const FOREIGN = [
  ["countryOfOrigin", "Country of origin"], ["nationality", "Nationality"], ["documentNumber", "Passport / alien ID no."],
  ["permitType", "Permit or visa type"], ["permitNumber", "Permit or visa no."],
  ["permitExpiry", "Permit expiry", "date"], ["embassyContact", "Embassy / home contact"],
];

export default function LearnerExtrasModal({ student, onClose }) {
  const base = `/students/${student._id}`;
  // null = not loaded (or not allowed), so blanks can never overwrite saved data
  const [foreign, setForeign] = useState(null);
  const [medical, setMedical] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [kind, setKind] = useState("birth_certificate");
  const [busy, setBusy] = useState(false);

  const loadDocuments = () =>
    API.get(`${base}/documents`).then((r) => setDocuments(r.data.documents)).catch(message);

  useEffect(() => {
    API.get(`${base}/foreign`)
      .then((r) => setForeign({ ...r.data.foreign, permitExpiry: r.data.foreign.permitExpiry?.slice(0, 10) || "" }))
      .catch(message);
    API.get(`${base}/medical`).then((r) => setMedical(r.data.medical)).catch(() => {});
    loadDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student._id]);

  const run = async (task, done) => {
    setBusy(true);
    try {
      await task();
      if (done) toast.success(done);
    } catch (err) {
      message(err);
    } finally {
      setBusy(false);
    }
  };

  const upload = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const data = new FormData();
    data.append("kind", kind);
    data.append("file", file);
    run(async () => {
      await API.post(`${base}/documents`, data, { timeout: 60000 });
      await loadDocuments();
    }, "Uploaded");
  };

  const open = (id) => {
    const tab = window.open("", "_blank"); // opened first so pop-up blockers allow it
    run(async () => {
      try {
        const r = await API.get(`${base}/documents/${id}`);
        if (tab) tab.location = r.data.url;
      } catch (err) {
        tab?.close();
        throw err;
      }
    });
  };

  const review = (id, status) =>
    run(async () => {
      await API.patch(`${base}/documents/${id}`, { status });
      await loadDocuments();
    }, "Saved");

  const fields = (list, value, set) =>
    list.map(([key, label, type = "text"]) => (
      <div key={key}>
        <label className={lbl}>{label}</label>
        <input type={type} value={value[key] || ""} onChange={(e) => set({ ...value, [key]: e.target.value })} className={inp} />
      </div>
    ));

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 max-h-[92vh] overflow-y-auto space-y-5">
        <div className="flex justify-between">
          <h3 className="text-lg font-bold">{student.firstName} {student.lastName}</h3>
          <button type="button" onClick={onClose} className="text-xs font-semibold">Close</button>
        </div>

        {foreign && (
          <section className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={!!foreign.isForeign}
                onChange={(e) => setForeign({ ...foreign, isForeign: e.target.checked })} />
              Foreign student
            </label>
            {foreign.isForeign && (
              <>
                <div>
                  <label className={lbl}>Document type</label>
                  <select value={foreign.documentType || ""} className={inp}
                    onChange={(e) => setForeign({ ...foreign, documentType: e.target.value })}>
                    <option value="">Select…</option>
                    <option value="passport">Passport</option>
                    <option value="alienId">Alien ID</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                {fields(FOREIGN, foreign, setForeign)}
              </>
            )}
            <button type="button" disabled={busy} className={btn}
              onClick={() => run(() => API.put(`${base}/foreign`, foreign), "Saved")}>
              Save nationality details
            </button>
          </section>
        )}

        {medical && (
          <section className="space-y-2 border-t pt-4">
            <p className="text-sm font-bold">Medical and emergency care (confidential)</p>
            {fields(MEDICAL, medical, setMedical)}
            <button type="button" disabled={busy} className={btn}
              onClick={() => run(() => API.put(`${base}/medical`, medical), "Saved")}>
              Save medical details
            </button>
          </section>
        )}

        <section className="space-y-2 border-t pt-4">
          <p className="text-sm font-bold">Documents (PDF, JPG or PNG, up to 5 MB)</p>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className={inp}>
            {KINDS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={busy} onChange={upload} className="text-xs" />
          {documents.map((d) => (
            <div key={d._id} className="flex items-center gap-2 text-xs border rounded-lg p-2">
              <button type="button" onClick={() => open(d._id)} className="flex-1 text-left underline truncate">
                {KINDS.find(([v]) => v === d.kind)?.[1]}: {d.fileName}
              </button>
              <select value={d.status} disabled={busy} onChange={(e) => review(d._id, e.target.value)} className="border rounded p-1">
                <option value="received">Received</option>
                <option value="pending">Pending verification</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
