// src/components/admin/fees/SponsorModal.jsx
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Modal, Field, btn, btnO, inp, kes, errMsg } from "./shared";

const chip = (on) => `rounded-lg border p-2.5 font-semibold ${on ? "border-orange-500 bg-orange-50 text-orange-700" : "border-slate-200 bg-white"}`;

export function AssignSponsorModal({ student: s, sponsors, onClose, onSaved }) {
  const [type, setType] = useState(s.sponsor ? "external" : "internal");
  const [list, setList] = useState(sponsors);
  const [sponsorId, setSponsorId] = useState(s.sponsor?.id || "");
  const [q, setQ] = useState("");
  const [cover, setCover] = useState("full");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [extras, setExtras] = useState([]);
  const [arrears, setArrears] = useState(false);
  const [data, setData] = useState(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([API.get(`/fees/student/${s.id}`), API.get("/fees/structures")])
      .then(([a, b]) => setData({ invoices: a.data.invoices, cur: b.data.current }))
      .catch((err) => toast.error(errMsg(err, "Failed to load this student's fees")));
  }, [s.id]);

  const key = (y, t) => `${y}|${t}`;
  const isEarly = (i) => !!data?.cur && key(i.academicYear, i.term).localeCompare(key(data.cur.year, data.cur.term), undefined, { numeric: true }) < 0;

  // what this student has: billed extras, old arrears, and a preview of the split
  const extraMap = new Map();
  let owed = 0, covered = 0, old = 0;
  for (const inv of data?.invoices || []) {
    let fixed = cover === "fixed" ? Number(value) || 0 : 0;
    for (const li of inv.lineItems) {
      const gross = li.amountExpected + (li.sponsored || 0);
      const due = Math.max(0, gross - li.amountPaid);
      const early = isEarly(inv) || li.kind === "arrears";
      owed += due;
      if (early) old += due;
      if (li.kind === "extra") extraMap.set(li.feeTypeId, { name: li.name, due: (extraMap.get(li.feeTypeId)?.due || 0) + due });
      if (early ? !arrears : li.kind === "extra" && !extras.includes(li.feeTypeId)) continue;
      let want = cover === "full" ? gross : cover === "percent" ? Math.round((gross * Math.min(100, Number(value) || 0)) / 100) : Math.min(gross, fixed);
      want = Math.min(want, due);
      fixed -= want;
      covered += want;
    }
  }

  const send = async (request, done) => {
    setBusy(true);
    try {
      await request();
      toast.success(done);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "Something went wrong"));
      setAsking(false);
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (type === "external") {
      if (!sponsorId) return toast.error("Choose a sponsor");
      if (!(parseFloat(value) > 0)) return toast.error("Enter the pledge amount");
    } else if (type === "internal") {
      if (cover !== "full" && !(Number(value) > 0)) return toast.error("Enter a value");
      if (!reason.trim()) return toast.error("Give a reason");
    }
    setAsking(true);
  };

  const confirmSave = () =>
    type === "none"
      ? send(() => API.delete(`/fees/sponsorship/${s.id}`), "Sponsorship removed")
      : send(() => API.put(`/fees/sponsorship/${s.id}`, type === "external"
          ? { sponsorId, amount: value.trim().endsWith("%") ? Math.round((s.billed * Math.min(100, parseFloat(value))) / 100) : value }
          : { type, cover, value, includeExtras: extras, includeArrears: arrears, reason }), "Sponsorship saved");

  const addSponsor = async () => {
    try {
      const { data: d } = await API.post("/fees/sponsors", { name: q.trim() });
      const added = { id: d.sponsor._id, name: d.sponsor.name };
      setList((l) => [...l, added]);
      setSponsorId(added.id);
      setQ("");
      onSaved();
    } catch (err) {
      toast.error(errMsg(err, "Failed to add sponsor"));
    }
  };

  const matches = list.filter((z) => z.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <Modal title={`Sponsorship: ${s.name}`} subtitle={data ? `Outstanding ${kes(owed)}` : "Loading fees…"} onClose={onClose}>
      <div className="grid grid-cols-3 gap-2">
        {[["none", "None"], ["internal", "School"], ["external", "External"]].map(([k, l]) => (
          <button key={k} onClick={() => { setType(k); setValue(""); setAsking(false); }} className={chip(type === k)}>{l}</button>
        ))}
      </div>

      {type === "external" && (
        <>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or type a new sponsor" className={inp} />
          <div className="max-h-40 overflow-y-auto space-y-1">
            {matches.map((z) => (
              <button key={z.id} onClick={() => setSponsorId(z.id)} className={`${chip(sponsorId === z.id)} w-full text-left`}>{z.name}</button>
            ))}
          </div>
          {q.trim() && !matches.some((z) => z.name.toLowerCase() === q.trim().toLowerCase()) && (
            <button onClick={addSponsor} className={`${btn} w-full`}>+ Add “{q.trim()}”</button>
          )}
          <Field label="Pledge (KES, or a percent like 50%)"><input value={value} onChange={(e) => setValue(e.target.value)} className={inp} /></Field>
        </>
      )}

      {type === "internal" && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {[["full", "Full fees"], ["percent", "Percentage"], ["fixed", "Fixed / term"]].map(([k, l]) => (
              <button key={k} onClick={() => { setCover(k); setValue(""); }} className={chip(cover === k)}>{l}</button>
            ))}
          </div>
          {cover !== "full" && <input type="number" min="1" value={value} onChange={(e) => setValue(e.target.value)} placeholder={cover === "percent" ? "Percent" : "KES per term"} className={inp} />}
          <p className="font-semibold">✓ Normal fees (always included)</p>
          {[...extraMap].map(([id, x]) => (
            <label key={id} className="flex gap-2">
              <input type="checkbox" checked={extras.includes(id)} onChange={(e) => setExtras((l) => (e.target.checked ? [...l, id] : l.filter((v) => v !== id)))} />
              <span className="flex-1">{x.name}</span><span>{kes(x.due)}</span>
            </label>
          ))}
          {old > 0 && (
            <label className="flex gap-2">
              <input type="checkbox" checked={arrears} onChange={(e) => setArrears(e.target.checked)} />
              <span className="flex-1">Old arrears</span><span>{kes(old)}</span>
            </label>
          )}
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" className={inp} />
          <p className="rounded-lg bg-slate-50 p-2.5">School covers <b>{kes(covered)}</b> · Parent pays <b>{kes(owed - covered)}</b></p>
        </>
      )}

      {asking ? (
        <div className="rounded-lg border border-orange-300 bg-orange-50 p-3 space-y-2">
          <p className="font-semibold">{type === "none" ? `Remove all sponsorship for ${s.name}? The parent will owe the full amount.` : `Save this sponsorship for ${s.name}?`}</p>
          <div className="flex gap-2">
            <button onClick={confirmSave} disabled={busy} className={btnO}>{busy ? "Saving…" : "Confirm"}</button>
            <button onClick={() => setAsking(false)} disabled={busy} className={btn}>Cancel</button>
          </div>
        </div>
      ) : (
        <button onClick={save} disabled={!data} className={`${btnO} w-full`}>{type === "none" ? "Remove sponsorship" : "Save sponsorship"}</button>
      )}
    </Modal>
  );
}
