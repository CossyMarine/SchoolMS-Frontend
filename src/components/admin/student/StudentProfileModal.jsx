// src/components/admin/student/StudentProfileModal.jsx
import { useEffect, useState } from "react";
import API from "../../../api/axios";
import LearnerRecordSummary from "./LearnerRecordSummary";

const kes = (n) => `KES ${Math.round(n || 0).toLocaleString()}`;
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
const cap = (s = "") => s.charAt(0).toUpperCase() + s.slice(1);

const STATUS_STYLES = {
  active: "bg-emerald-50 text-emerald-700",
  suspended: "bg-red-50 text-red-600",
  transferred: "bg-slate-100 text-slate-600",
  graduated: "bg-blue-50 text-blue-600",
  archived: "bg-slate-100 text-slate-500",
};

function Section({ title, children }) {
  return (
    <div className="mt-5">
      <p className="text-[11px] font-bold uppercase text-slate-500 mb-1">{title}</p>
      <div className="divide-y divide-slate-100 text-xs">{children}</div>
    </div>
  );
}

function Row({ k, children }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-slate-500">{k}</dt>
      <dd className="font-semibold text-right">{children}</dd>
    </div>
  );
}

function Meter({ pct, color = "bg-orange-500" }) {
  return (
    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden my-2.5">
      <div className={`h-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}

function PortalLogin({ student }) {
  const [login, setLogin] = useState(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = `/students/${student._id}/login`;

  useEffect(() => {
    API.get(url)
      .then((res) => setLogin(res.data))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load login"));
  }, [url]);

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (login.exists && !window.confirm("Reset this student's password?")) return;
    run(async () => {
      const res = await API.post(url);
      setPassword(res.data.password);
      setLogin((l) => ({ ...l, exists: true, isActive: l.exists ? l.isActive : true }));
    });
  };

  const toggle = () =>
    run(async () => {
      const res = await API.patch(url, { isActive: !login.isActive });
      setLogin((l) => ({ ...l, isActive: res.data.isActive }));
    });

  return (
    <Section title="Portal login">
      {error && <p className="py-2 text-red-600">{error}</p>}
      {login && (
        <>
          <Row k="Status">
            {!login.exists ? "No login yet" : login.isActive ? "Active" : "Disabled"}
          </Row>
          {login.exists && <Row k="Last sign-in">{fmtDate(login.lastLoginAt)}</Row>}
          {password && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 my-2">
              <p>Username: <b className="font-mono">{student.admissionNumber}</b></p>
              <p>Password: <b className="font-mono">{password}</b></p>
              <p className="text-[11px] text-slate-500 mt-1">Write it down now. It won't be shown again.</p>
            </div>
          )}
          <div className="flex gap-2 py-2">
            <button
              onClick={save}
              disabled={busy || student.status !== "active"}
              className="flex-1 border border-slate-300 hover:bg-slate-50 disabled:opacity-50 font-semibold py-2 rounded-lg"
            >
              {login.exists ? "Reset password" : "Create login"}
            </button>
            {login.exists && (
              <button
                onClick={toggle}
                disabled={busy}
                className="flex-1 border border-slate-300 hover:bg-slate-50 disabled:opacity-50 font-semibold py-2 rounded-lg"
              >
                {login.isActive ? "Disable" : "Enable"}
              </button>
            )}
          </div>
        </>
      )}
    </Section>
  );
}

export default function StudentProfileModal({ studentId, onClose, onEdit, onOpenFees }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setData(null);
    setError("");
    API.get(`/students/${studentId}/profile`)
      .then((res) => alive && setData(res.data))
      .catch((err) => alive && setError(err.response?.data?.message || "Failed to load student"));
    return () => { alive = false; };
  }, [studentId]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const s = data?.student;
  const fees = data?.fees;
  const att = data?.attendance;
  const acad = data?.academics;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl w-full max-w-md p-6 border border-slate-200 shadow-xl relative max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-slate-700">
          <i className="fa-solid fa-xmark text-xl" />
        </button>

        {error ? (
          <p className="text-sm text-red-600 py-8 text-center">{error}</p>
        ) : !data ? (
          <p className="text-sm text-slate-400 py-10 text-center">Loading…</p>
        ) : (
          <>
            <div className="flex items-center gap-4 pr-6">
              <div className="w-14 h-14 shrink-0 rounded-full bg-orange-100 text-orange-600 font-bold text-lg flex items-center justify-center">
                {(s.firstName?.[0] || "") + (s.lastName?.[0] || "")}
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-base truncate">{s.firstName} {s.lastName}</h3>
                <p className="text-xs font-mono text-slate-500">{s.admissionNumber}</p>
                <span className={`inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold rounded-full capitalize ${STATUS_STYLES[s.status] || "bg-slate-100 text-slate-600"}`}>
                  {s.status}
                </span>
              </div>
            </div>

            <Section title="Details">
              <Row k="Class">{s.class?.name}{s.stream ? ` ${s.stream}` : ""}</Row>
              {s.dorm && <Row k="Dorm">{s.dorm.name}</Row>}
              <Row k="Gender">{cap(s.gender) || "—"}</Row>
              <Row k="Date of birth">{fmtDate(s.dateOfBirth)}</Row>
              <Row k="Admitted">{fmtDate(s.admissionDate)}</Row>
              {s.displayRole && <Row k="Display role">{s.displayRole}</Row>}
            </Section>

            <LearnerRecordSummary studentId={s._id} />

            <PortalLogin key={s._id} student={s} />

            <Section title="Guardians">
              {s.guardians?.length ? (
                s.guardians.map((g, i) => (
                  <Row key={i} k={`${g.relationship || "Guardian"}${g.isPrimaryContact ? " · primary" : ""}`}>
                    {g.name}
                    {g.phone && (
                      <a href={`tel:${g.phone}`} className="block text-[11px] font-normal text-orange-600">{g.phone}</a>
                    )}
                  </Row>
                ))
              ) : (
                <p className="py-2.5 text-slate-400">No guardians on record</p>
              )}
            </Section>

            <Section title={`Fees${fees.academicYear ? ` · ${fees.academicYear}` : ""}`}>
              {fees.hasInvoice ? (
                <>
                  <Row k="Billed">{kes(fees.billed)}</Row>
                  <Row k="Paid">{kes(fees.paid)}</Row>
                  <Row k="Balance">
                    <span className={fees.balance > 0 ? "text-red-600" : "text-emerald-600"}>
                      {fees.balance > 0 ? kes(fees.balance) : "Cleared"}
                    </span>
                  </Row>
                  <div><Meter pct={fees.billed ? (fees.paid / fees.billed) * 100 : 0} color="bg-emerald-500" /></div>
                </>
              ) : (
                <p className="py-2.5 text-slate-400">No invoices generated yet</p>
              )}
            </Section>

            <Section title="Academics & attendance">
              <Row k="Average score">
                {acad.mean === null ? (
                  <span className="font-normal text-slate-400">No approved results yet</span>
                ) : (
                  `${acad.mean}% (${acad.grade})`
                )}
              </Row>
              {acad.exams.slice(0, 4).map((e) => (
                <Row key={e.id} k={`${e.name}${e.term ? ` · ${e.term}` : ""}`}>{e.mean}% · {e.grade}</Row>
              ))}
              <Row k={`Attendance (last ${att.windowDays} days)`}>
                {att.pct === null ? <span className="font-normal text-slate-400">Not recorded</span> : `${att.pct}%`}
              </Row>
              {att.pct !== null && (
                <div>
                  <Meter pct={att.pct} color={att.pct >= 90 ? "bg-emerald-500" : att.pct >= 85 ? "bg-orange-400" : "bg-red-500"} />
                </div>
              )}
            </Section>

            {s.classHistory?.length > 0 && (
              <Section title="Class history">
                {[...s.classHistory].reverse().map((h, i) => (
                  <Row key={i} k={`${cap(h.action)}${h.academicYear ? ` · ${h.academicYear}` : ""}`}>
                    {h.class?.name}{h.stream ? ` ${h.stream}` : ""}
                  </Row>
                ))}
              </Section>
            )}

            <div className="grid grid-cols-2 gap-2 mt-6">
              <button
                onClick={onOpenFees}
                className="border border-slate-300 hover:bg-slate-50 text-xs font-semibold py-2.5 rounded-lg"
              >
                <i className="fa-solid fa-wallet text-orange-500 mr-1" />Fee ledger
              </button>
              <button
                onClick={() => onEdit(s)}
                className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold py-2.5 rounded-lg"
              >
                <i className="fa-solid fa-pen mr-1" />Edit
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
