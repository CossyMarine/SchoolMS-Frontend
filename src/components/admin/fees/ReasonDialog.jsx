// src/components/admin/fees/ReasonDialog.jsx — confirm a risky action and collect the reason
import { useState } from "react";
import { Modal, Field, btn, btnO, inp } from "./shared";

export default function ReasonDialog({ title, message, confirmLabel, onConfirm, onClose }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const short = reason.trim().length < 4;

  const go = async () => {
    setBusy(true);
    const ok = await onConfirm(reason.trim());
    if (ok) onClose();
    else setBusy(false);
  };

  return (
    <Modal title={title} onClose={onClose}>
      <p>{message}</p>
      <Field label="Reason (at least 4 characters)">
        <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} className={inp} />
      </Field>
      <div className="flex gap-2">
        <button onClick={go} disabled={short || busy} className={`${btnO} disabled:opacity-40`}>{busy ? "Please wait…" : confirmLabel}</button>
        <button onClick={onClose} disabled={busy} className={btn}>Cancel</button>
      </div>
    </Modal>
  );
}
