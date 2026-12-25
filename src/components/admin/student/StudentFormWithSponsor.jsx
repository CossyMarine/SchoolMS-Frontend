// src/components/admin/student/StudentFormWithSponsor.jsx — admission form, extras, sponsor step
import { useRef, useState } from "react";
import API from "../../../api/axios";
import StudentFormModal from "./StudentFormModal";
import LearnerExtrasModal from "./LearnerExtrasModal";
import { AssignSponsorModal } from "../fees/SponsorModal";

export default function StudentFormWithSponsor(props) {
  const [step, setStep] = useState(null); // { student, sponsors }
  const [extras, setExtras] = useState(false);
  const admitted = useRef(false);

  const saved = async (created) => {
    if (!created) return props.onSaved();
    admitted.current = true;
    try {
      const [a, b] = await Promise.all([API.get("/fees/sponsors"), API.get(`/fees/student/${created._id}`)]);
      const billed = b.data.invoices.reduce((t, i) => t + i.totalExpected, 0);
      setStep({ sponsors: a.data.sponsors, student: { id: created._id, name: `${created.firstName} ${created.lastName}`, billed, sponsor: null } });
    } catch {
      props.onSaved(); // no fees access: finish without the sponsor step
      props.onClose();
    }
  };

  const finish = () => {
    props.onSaved();
    props.onClose();
  };

  if (step) return <AssignSponsorModal student={step.student} sponsors={step.sponsors} onClose={finish} onSaved={() => {}} />;

  return (
    <>
      <StudentFormModal {...props} onSaved={saved} onClose={() => !admitted.current && props.onClose()} />
      {props.student && (
        <button type="button" onClick={() => setExtras(true)}
          className="fixed bottom-4 left-4 z-[55] px-4 py-2 text-xs font-bold bg-slate-800 text-white rounded-full shadow-lg">
          Health, documents &amp; nationality
        </button>
      )}
      {extras && <LearnerExtrasModal student={props.student} onClose={() => setExtras(false)} />}
    </>
  );
}
