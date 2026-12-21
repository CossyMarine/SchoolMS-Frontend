// src/components/admin/fees/FeeSetupModals.jsx — billing run, per-student exceptions, fee history
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { btn, btnO, inp, kes, errMsg, Modal, Badge } from "./shared";

// Terms of every academic year in calendar order — mirrors the server's listPeriods()
export function periodsOf(school) {
  const out = [];
  [...(school?.academicYears || [])]
    .sort((a, b) => String(a.year).localeCompare(String(b.year), undefined, { numeric: true }))
    .forEach((y) =>
      (y.terms || []).forEach((t) =>
        out.push({ year: y.year, term: t.name, key: `${y.year}|${t.name}`, ordinal: out.length, isCurrent: !!(y.isCurrent && t.isCurrent), yearIsCurrent: !!y.isCurrent })
      )
    );
  const current = out.find((p) => p.isCurrent) || out.find((p) => p.yearIsCurrent) || null;
  return { periods: out, current };
}

/* ------------------------------ bill a term ------------------------------ */

export function BillingModal({ school, onClose, onDone }) {
  const { periods, current } = useMemo(() => periodsOf(school), [school]);
  const [key, setKey] = useState(current?.key || "");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!key) return;
    let live = true;
    setData(null);
    const [academicYear, term] = key.split("|");
    API.get("/fees/billing/preview", { params: { academicYear, term }, timeout: 60000 })
      .then((r) => live && setData(r.data))
      .catch((e) => toast.error(errMsg(e, "Preview failed")));
    return () => { live = false; };
  }, [key]);

  const run = async () => {
    const [academicYear, term] = key.split("|");
    setBusy(true);
    try {
      const r = await API.post("/fees/billing/run", { academicYear, term }, { timeout: 120000 });
      toast.success(`Billed ${kes(r.data.amount)} across ${r.data.students} students`);
      onDone();
      onClose();
    } catch (e) {
      toast.error(errMsg(e, "Billing failed — nothing was saved"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Bill a term" subtitle="Adds every active fee to each student's invoice. Nothing is saved until you confirm, and lines a student already has are never doubled." onClose={onClose} wide>
      <label className="block text-[11px] font-semibold text-slate-500">
        Term
        <select value={key} onChange={(e) => setKey(e.target.value)} className={`${inp} mt-1 max-w-xs`}>
          {periods.map((p) => <option key={p.key} value={p.key}>{p.term} {p.year}{p.isCurrent ? " (current)" : ""}</option>)}
        </select>
      </label>

      {!data ? (
        <p className="text-slate-400 py-4">Working out what would be billed…</p>
      ) : data.newLines === 0 ? (
        <div className="bg-emerald-50 text-emerald-700 rounded-lg p-3">Everything for {data.period.term} {data.period.year} is already billed.</div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {[["Students", data.students], ["New lines", data.newLines], ["Amount", kes(data.amount)]].map(([l, v]) => (
              <div key={l} className="border border-slate-200 rounded-lg p-3">
                <p className="text-[10px] font-semibold text-slate-500 uppercase">{l}</p>
                <p className="text-lg font-bold">{v}</p>
              </div>
            ))}
          </div>
          <table className="w-full text-left">
            <thead className="text-slate-500 uppercase text-[10px]"><tr><th className="py-1">Fee</th><th>Students</th><th className="text-right">Amount</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.byFee.map((f) => (
                <tr key={f.id}><td className="py-1.5 font-semibold">{f.name}</td><td>{f.lines}</td><td className="text-right">{kes(f.amount)}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {data?.noAmount?.length > 0 && (
        <p className="bg-amber-50 text-amber-700 rounded-lg p-3">
          No amount is set for {data.period.term} on: <b>{data.noAmount.join(", ")}</b>. Edit the fee if it should be charged this term.
        </p>
      )}
      <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
        <button onClick={onClose} className={btn}>Cancel</button>
        <button onClick={run} disabled={busy || !data || data.newLines === 0} className={btnO}>{busy ? "Billing…" : "Bill now"}</button>
      </div>
    </Modal>
  );
}

/* ------------------------- exclusions / opt-ins per fee ------------------------- */

export function FeeStudentsModal({ fee, onClose, onChanged }) {
  const [q, setQ] = useState("");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");

  const load = async (term = q) => {
    try {
      setData((await API.get(`/fees/structures/${fee.id}/students`, { params: { q: term } })).data);
    } catch (e) {
      toast.error(errMsg(e, "Failed to load students"));
    }
  };
  useEffect(() => { load(""); }, []); // eslint-disable-line
  useEffect(() => {
    const t = setTimeout(() => load(q), 300);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line

  const set = async (s, mode) => {
    let reason = "";
    if (mode === "exclude") {
      reason = (window.prompt(`Why is ${s.name} not charged ${fee.name}?`) || "").trim();
      if (reason.length < 4) return toast.info("A short reason is required");
    }
    setBusy(s.id);
    try {
      const r = (await API.put(`/fees/structures/${fee.id}/students/${s.id}`, { mode, reason })).data;
      if (r.keptPaid) toast.info("Part of this fee is already paid, so it was left on the invoice");
      await load();
      onChanged();
    } catch (e) {
      toast.error(errMsg(e, "Failed to save"));
    } finally {
      setBusy("");
    }
  };

  return (
    <Modal title={fee.optional ? `Who takes ${fee.name}` : `Exclusions — ${fee.name}`} wide onClose={onClose}
      subtitle={fee.optional ? "Optional fee: only students you opt in are charged." : "Everyone in scope is charged unless excluded here. Unpaid lines for this and later terms are removed; past terms are never changed silently."}>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or adm no…" className={inp} />
      <div className="max-h-96 overflow-y-auto border border-slate-200 rounded-lg">
        <table className="w-full text-left">
          <tbody className="divide-y divide-slate-100">
            {!data ? (
              <tr><td className="p-4 text-slate-400">Loading…</td></tr>
            ) : data.students.length === 0 ? (
              <tr><td className="p-4 text-slate-400">No students in scope</td></tr>
            ) : data.students.map((s) => (
              <tr key={s.id}>
                <td className="px-3 py-2 font-mono font-semibold">{s.admissionNumber}</td>
                <td className="px-3 py-2">{s.name}<div className="text-[10px] text-slate-400">{s.className}</div></td>
                <td className="px-3 py-2">
                  {s.mode === "exclude" && <Badge tone="bg-red-50 text-red-700">Excluded{s.reason ? ` · ${s.reason}` : ""}</Badge>}
                  {s.mode === "include" && <Badge tone="bg-emerald-50 text-emerald-700">Opted in</Badge>}
                  {!s.mode && <span className="text-slate-400">{fee.optional ? "Not taking" : "Charged"}</span>}
                </td>
                <td className="px-3 py-2 text-right">
                  {fee.optional ? (
                    s.mode === "include"
                      ? <button disabled={busy === s.id} onClick={() => set(s, "clear")} className="text-red-600 font-semibold hover:underline">Opt out</button>
                      : <button disabled={busy === s.id} onClick={() => set(s, "include")} className="text-orange-600 font-semibold hover:underline">Opt in</button>
                  ) : s.mode === "exclude" ? (
                    <button disabled={busy === s.id} onClick={() => set(s, "clear")} className="text-orange-600 font-semibold hover:underline">Charge again</button>
                  ) : (
                    <button disabled={busy === s.id} onClick={() => set(s, "exclude")} className="text-red-600 font-semibold hover:underline">Exclude</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-slate-400">Showing up to 300 students. For long lists use the Excel “Exceptions” import.</p>
    </Modal>
  );
}

/* ------------------------------ change history ------------------------------ */

export function FeeHistoryModal({ fee, onClose }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    API.get(`/fees/structures/${fee.id}`).then((r) => setData(r.data.fee)).catch((e) => toast.error(errMsg(e, "Failed to load history")));
  }, [fee.id]);

  return (
    <Modal title={`History — ${fee.name}`} subtitle="Every change is also recorded on the tamper-evident ledger chain." onClose={onClose} wide>
      {!data ? <p className="text-slate-400">Loading…</p> : (
        <div className="space-y-3 max-h-[28rem] overflow-y-auto">
          {data.history.map((h, i) => (
            <div key={i} className="border-l-2 border-orange-300 pl-3">
              <p className="font-semibold capitalize">{h.action} <span className="font-normal text-slate-500">· {h.byName || "—"} · {new Date(h.at).toLocaleString("en-GB")}</span></p>
              {h.note && <p className="text-slate-600">{h.note}</p>}
              {(h.changes || []).map((c) => (
                <p key={c.field} className="text-slate-500"><b>{c.field}:</b> {c.from} <i className="fa-solid fa-arrow-right text-[9px] mx-1" /> {c.to}</p>
              ))}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
