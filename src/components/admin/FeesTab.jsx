// src/components/admin/FeesTab.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { printHTML, sponsorInvoiceHTML } from "../../utils/printDoc";
import { btn, btnO, kes } from "./fees/shared";
import StudentsView from "./fees/StudentsView";
import FeeSetupView from "./fees/FeeSetupView";
import SponsorsView from "./fees/SponsorsView";
import LedgerView from "./fees/LedgerView";
import AuditView from "./fees/AuditView";
import FeeReport from "./fees/FeeReport";
import { BillingModal } from "./fees/FeeSetupModals";
import {
  PayModal, StatementModal, ReverseModal, SponsorFormModal,
  SponsorStudentsModal, SponsorPayModal, RemindModal, ImportResultModal,
} from "./fees/FeesModals";
import { AssignSponsorModal } from "./fees/SponsorModal";
import BursaryModal from "./fees/BursaryModal";

const TABS = [
  ["students", "Students & Arrears"],
  ["setup", "Fee Setup"],
  ["sponsors", "Sponsorship"],
  ["ledger", "Transactions"],
  ["audit", "Adjustments & Audit"],
];

export default function FeesTab({ focusStudentId, onFocusHandled }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [view, setView] = useState("students");
  const [roster, setRoster] = useState({ academicYear: null, students: [] });
  const [sponsors, setSponsors] = useState([]);
  const [classes, setClasses] = useState([]);
  const [school, setSchool] = useState(null);
  const [pending, setPending] = useState(null); // fees waiting to be billed for the current term
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [modal, setModal] = useState(null);
  const [reversing, setReversing] = useState(null);

  const load = useCallback(async () => {
    const [r, s, c, sc, pv] = await Promise.allSettled([
      API.get("/fees/roster", { timeout: 30000 }),
      API.get("/fees/sponsors", { timeout: 30000 }),
      API.get("/classes"),
      API.get("/school-config"),
      isAdmin ? API.get("/fees/billing/preview", { timeout: 30000 }) : Promise.reject(),
    ]);
    if (r.status === "fulfilled") setRoster(r.value.data);
    else toast.error(r.reason?.response?.data?.message || "Failed to load fees");
    if (s.status === "fulfilled") setSponsors(s.value.data.sponsors || []);
    if (c.status === "fulfilled") setClasses(c.value.data.classes || []);
    if (sc.status === "fulfilled") setSchool(sc.value.data.school);
    setPending(pv.status === "fulfilled" && pv.value.data.newLines > 0 ? pv.value.data : null);
    setLoading(false);
  }, [isAdmin]);
  useEffect(() => { load(); }, [load]);

  const changed = useCallback(() => {
    load();
    setRefreshKey((k) => k + 1);
  }, [load]);

  const students = roster.students;
  const byId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const outstanding = students.reduce((a, s) => a + s.balance, 0);
  const arrears = students.reduce((a, s) => a + (s.arrears || 0), 0);

  useEffect(() => {
    if (!focusStudentId || loading) return;
    if (byId.has(focusStudentId)) setModal({ type: "statement", studentId: focusStudentId });
    else toast.info("That student has no fee record yet");
    onFocusHandled?.();
  }, [focusStudentId, loading, byId, onFocusHandled]);

  const open = setModal;
  const close = () => setModal(null);
  const student = modal?.studentId ? byId.get(modal.studentId) : null;
  const sponsor = modal?.sponsorId ? sponsors.find((z) => z.id === modal.sponsorId) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Fees &amp; Arrears</h2>
          <p className="text-xs text-slate-500">
            {students.length} students · {kes(outstanding)} owed{arrears ? ` (${kes(arrears)} is arrears from earlier terms)` : ""}
            {roster.academicYear ? ` · ${roster.academicYear}` : ""}
          </p>
        </div>
        <div className="ml-auto">
          <FeeReport classes={classes} />
        </div>
        <button onClick={() => open({ type: "bursary" })} className={`${btn} print:hidden`}>Record bursary</button>
        <button onClick={() => open({ type: "pay" })} className={`${btnO} print:hidden`}><i className="fa-solid fa-plus mr-1" />Record payment</button>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200 print:hidden">
        {TABS.map(([key, label]) => (
          <button key={key} onClick={() => setView(key)}
            className={`px-4 py-2 text-xs font-semibold border-b-2 -mb-px ${view === key ? "border-orange-500 text-orange-600" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {label}
          </button>
        ))}
      </div>

      {isAdmin && pending && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs print:hidden">
          <span className="text-amber-800">
            <i className="fa-solid fa-circle-info mr-1.5" />
            <b>{pending.newLines}</b> fee lines ({kes(pending.amount)}) for <b>{pending.period.term} {pending.period.year}</b> haven't been billed yet — e.g. new students, a new fee or a new term.
          </span>
          <button onClick={() => open({ type: "billing" })} className={btn}>Review &amp; bill</button>
        </div>
      )}

      {view === "students" && (
        <StudentsView students={students} sponsors={sponsors} classes={classes} school={school} loading={loading} open={open} onChanged={changed} />
      )}
      {view === "setup" && (
        school ? (
          <FeeSetupView school={school} classes={classes} canEdit={isAdmin} open={open} onChanged={changed} refreshKey={refreshKey} />
        ) : <div className="p-10 text-center text-slate-400 text-sm">Loading…</div>
      )}
      {view === "sponsors" && <SponsorsView sponsors={sponsors} school={school} open={open} />}
      {view === "ledger" && (
        <LedgerView school={school} isAdmin={isAdmin} rosterById={byId} refreshKey={refreshKey} onReverse={setReversing} />
      )}
      {view === "audit" && <AuditView students={students} onChanged={changed} />}

      {modal?.type === "pay" && (
        <PayModal students={students} student={student} school={school} onClose={close} onSaved={changed} />
      )}
      {modal?.type === "bursary" && <BursaryModal students={students} onClose={close} onSaved={changed} />}
      {modal?.type === "statement" && student && (
        <StatementModal
          student={student} school={school} isAdmin={isAdmin} refreshKey={refreshKey} onClose={close}
          onPay={(s) => open({ type: "pay", studentId: s.id })} onReverse={setReversing}
        />
      )}
      {modal?.type === "assign" && student && (
        <AssignSponsorModal student={student} sponsors={sponsors} onClose={close} onSaved={changed} />
      )}
      {modal?.type === "sponsorForm" && <SponsorFormModal onClose={close} onSaved={changed} />}
      {modal?.type === "sponsorStudents" && sponsor && (
        <SponsorStudentsModal
          sponsor={sponsor} school={school} onClose={close}
          onPay={(z) => open({ type: "sponsorPay", sponsorId: z.id })}
          onInvoice={(z, sch) => printHTML(sponsorInvoiceHTML({ school: sch, sponsor: z }))}
        />
      )}
      {modal?.type === "sponsorPay" && sponsor && <SponsorPayModal sponsor={sponsor} school={school} onClose={close} onSaved={changed} />}
      {modal?.type === "remind" && (
        <RemindModal targets={modal.ids.map((id) => byId.get(id)).filter(Boolean)} school={school} onClose={close} />
      )}
      {modal?.type === "importResult" && <ImportResultModal result={modal.result} onClose={close} />}
      {modal?.type === "billing" && school && <BillingModal school={school} onClose={close} onDone={changed} />}

      {reversing && <ReverseModal payment={reversing} onClose={() => setReversing(null)} onDone={changed} />}
    </div>
  );
}
