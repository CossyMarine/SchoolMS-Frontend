// src/components/admin/student/StudentFormWithSponsor.jsx — admission form, success screen, extras
import { useRef, useState } from "react";
import StudentFormModal from "./StudentFormModal";
import LearnerExtrasModal from "./LearnerExtrasModal";
import { Modal, btnO } from "../fees/shared";

export default function StudentFormWithSponsor(props) {
  const [done, setDone] = useState(null); // the student just admitted
  const [extras, setExtras] = useState(false);
  const admitted = useRef(false);

  const saved = (created) => {
    if (!created) return props.onSaved();
    admitted.current = true;
    setDone(created);
  };

  const finish = () => {
    props.onSaved();
    props.onClose();
  };

  if (done) {
    const classId = done.class?._id || done.class;
    const className = done.class?.name || props.classes?.find((c) => c._id === classId)?.name || "";
    const grade = [className, done.stream].filter(Boolean).join(" ");

    return (
      <Modal title="Admission successful" onClose={finish}>
        <div className="text-center space-y-3 py-2">
          <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-2xl">
            <i className="fa-solid fa-check" />
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900">{done.firstName} {done.lastName}</p>
            <p className="text-sm text-slate-600">has been admitted{grade ? ` to ${grade}` : ""}.</p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-slate-500">Admission number</p>
            <p className="text-xl font-bold text-slate-900">{done.admissionNumber}</p>
          </div>
        </div>
        <button onClick={finish} className={`${btnO} w-full`}>Done</button>
      </Modal>
    );
  }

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
