// src/components/admin/FeesTab.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { printHTML, sponsorInvoiceHTML } from "../../utils/printDoc";
import { btn, btnO, kes } from "./fees/shared";
import StudentsView from "./fees/StudentsView";
import SponsorsView from "./fees/SponsorsView";
import LedgerView from "./fees/LedgerView";
import AuditView from "./fees/AuditView";
import {
  PayModal, StatementModal, ReverseModal, SponsorFormModal, AssignSponsorModal,
  SponsorStudentsModal, SponsorPayModal, RemindModal, ImportResultModal, InvoicesModal,
} from "./fees/FeesModals";

const TABS = [
  ["students", "Students"],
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
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [modal, setModal] = useState(null);
  const [reversing, setReversing] = useState(null);

  const load = useCallback(async () => {
    const [r, s, c, sc] = await Promise.allSettled([
      API.get("/fees/roster", { timeout: 30000 }),
      API.get("/fees/sponsors", { timeout: 30000 }),
      API.get("/classes"),
      API.get("/school-config"),
    ]);
    if (r.status === "fulfilled") setRoster(r.value.data);
    else toast.error(r.reason?.response?.data?.message || "Failed to load fees");
    if (s.status === "fulfilled") setSponsors(s.value.data.sponsors || []);
    if (c.status === "fulfilled") setClasses(c.value.data.classes || []);
    if (sc.status === "fulfilled") setSchool(sc.value.data.school);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const changed = useCallback(() => {
    load();
    setRefreshKey((k) => k + 1);
  }, [load]);

  const students = roster.students;
  const byId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const outstanding = students.reduce((a, s) => a + s.balance, 0);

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
            {students.length} students · {kes(outstanding)} outstanding{roster.academicYear ? ` · ${roster.academicYear}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          {TABS.map(([key, label]) => (
            <button key={key} onClick={() => setView(key)} className={view === key ? btnO : btn}>{label}</button>
          ))}
          <button onClick={() => open({ type: "invoices" })} className={btn}><i className="fa-solid fa-file-invoice text-orange-500 mr-1" />Generate invoices</button>
          <button onClick={() => open({ type: "pay" })} className={btnO}><i className="fa-solid fa-plus mr-1" />Record payment</button>
        </div>
      </div>

      {view === "students" && (
        <StudentsView students={students} sponsors={sponsors} classes={classes} school={school} loading={loading} open={open} onChanged={changed} />
      )}
      {view === "sponsors" && <SponsorsView sponsors={sponsors} school={school} open={open} />}
      {view === "ledger" && (
        <LedgerView school={school} isAdmin={isAdmin} rosterById={byId} refreshKey={refreshKey} onReverse={setReversing} />
      )}
      {view === "audit" && <AuditView students={students} onChanged={changed} />}

      {modal?.type === "pay" && (
        <PayModal students={students} student={student} school={school} onClose={close} onSaved={changed} />
      )}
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
      {modal?.type === "invoices" && <InvoicesModal classes={classes} school={school} onClose={close} onGenerated={changed} />}

      {reversing && <ReverseModal payment={reversing} onClose={() => setReversing(null)} onDone={changed} />}
    </div>
  );
}
