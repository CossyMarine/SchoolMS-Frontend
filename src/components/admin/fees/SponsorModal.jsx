import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Modal, Field, btn, btnO, inp, kes, errMsg, Badge } from "./shared";

const chip = (on) => `rounded-lg border p-2.5 font-semibold ${on ? "border-orange-500 bg-orange-50 text-orange-700" : "border-slate-200 bg-white"}`;
const label = (p) => (p?.academicYear ? `${p.term} ${p.academicYear}` : "");
const pack = (p) => (p ? `${p.academicYear}|${p.term}` : "");
const unpack = (v) => {
  if (!v) return undefined;
  const [academicYear, term] = v.split("|");
  return { academicYear, term };
};

function TermSelect({ periods, value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={inp}>
      <option value="">Current term</option>
      {periods.slice(1).map((p) => <option key={pack(p)} value={pack(p)}>{label(p)}</option>)}
    </select>
  );
}

export function AssignSponsorModal({ student: s, sponsors, onClose, onSaved }) {
  const [tab, setTab] = useState(s.sponsor ? "external" : "internal");
  const [list, setList] = useState(sponsors);
  const [history, setHistory] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [q, setQ] = useState("");
  const [f, setF] = useState({
    sponsorId: s.sponsor?.id || "", amount: "", cover: "full", value: "", totalCap: "",
    from: "", mode: "open", count: "3", until: "", reason: "", extras: [], arrears: false,
  });
  const [preview, setPreview] = useState(null);
  const [stop, setStop] = useState({ from: "", reason: "" });
  const [busy, setBusy] = useState(false);

  const set = (patch) => { setF((x) => ({ ...x, ...patch })); setPreview(null); };

  const load = useCallback(() => {
    Promise.all([API.get(`/fees/sponsorship/${s.id}`), API.get(`/fees/student/${s.id}`)])
      .then(([a, b]) => { setHistory(a.data); setInvoices(b.data.invoices || []); })
      .catch((err) => toast.error(errMsg(err, "Failed to load sponsorship")));
  }, [s.id]);
  useEffect(() => { load(); }, [load]);

  const periods = history?.periods || [];
  const records = history?.records || [];
  const live = records.find((r) => ["active", "scheduled", "ending"].includes(r.status));
  const paused = records[0]?.status === "paused" ||
    (records[0]?.status === "cancelled" && records[0]?.closeKind === "paused");
  const extras = new Map(invoices.flatMap((i) => i.lineItems).filter((l) => l.kind === "extra").map((l) => [l.feeTypeId, l.name]));

  const run = async (request) => {
    setBusy(true);
    try {
      const { data } = await request();
      toast.success(data.message);
      setPreview(null);
      load();
      onSaved();
    } catch (err) {
      toast.error(errMsg(err, "Something went wrong"));
    } finally {
      setBusy(false);
    }
  };

  const internal = (extra) => ({
    type: "internal", cover: f.cover, value: f.value, totalCap: f.totalCap || undefined,
    from: unpack(f.from), duration: { mode: f.mode, count: Number(f.count), ...unpack(f.until) },
    includeExtras: f.extras, includeArrears: f.arrears, reason: f.reason, ...extra,
  });

  const review = async () => {
    setBusy(true);
    try {
      const { data } = await API.put(`/fees/sponsorship/${s.id}`, internal({ preview: true }));
      setPreview(data.terms);
    } catch (err) {
      toast.error(errMsg(err, "Could not preview"));
    } finally {
      setBusy(false);
    }
  };

  const saveExternal = () => {
    const amount = f.amount.trim().endsWith("%")
      ? Math.round((s.billed * Math.min(100, parseFloat(f.amount))) / 100)
      : f.amount;
    run(() => API.put(`/fees/sponsorship/${s.id}`, { sponsorId: f.sponsorId, amount, reason: f.reason }));
  };

  const end = (kind) => {
    if (!stop.reason.trim()) return toast.error("Give a reason");
    if (!window.confirm(`${kind === "paused" ? "Pause" : "Stop"} sponsorship for ${s.name}?`)) return;
    run(() => API.delete(`/fees/sponsorship/${s.id}`, { data: { kind, reason: stop.reason, from: unpack(stop.from) } }));
  };

  const resume = () => {
    if (!stop.reason.trim()) return toast.error("Give a reason");
    run(() => API.post(`/fees/sponsorship/${s.id}/resume`, { reason: stop.reason, from: unpack(stop.from) }));
  };

  const addSponsor = async () => {
    try {
      const { data } = await API.post("/fees/sponsors", { name: q.trim() });
      setList((l) => [...l, { id: data.sponsor._id, name: data.sponsor.name }]);
      set({ sponsorId: data.sponsor._id });
      setQ("");
      onSaved();
    } catch (err) {
      toast.error(errMsg(err, "Failed to add sponsor"));
    }
  };

  const matches = list.filter((z) => z.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <Modal title={`Sponsorship: ${s.name}`} subtitle={history ? `Balance ${kes(s.balance)}` : "Loading…"} onClose={onClose}>
      <div className="grid grid-cols-3 gap-2">
        {[["internal", "School"], ["external", "External"], ["history", "History"]].map(([k, l]) => (
          <button key={k} onClick={() => { setTab(k); setPreview(null); }} className={chip(tab === k)}>{l}</button>
        ))}
      </div>

      {tab === "external" && (
        <>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or type a new sponsor" className={inp} />
          <div className="max-h-40 overflow-y-auto space-y-1">
            {matches.map((z) => (
              <button key={z.id} onClick={() => set({ sponsorId: z.id })} className={`${chip(f.sponsorId === z.id)} w-full text-left`}>{z.name}</button>
            ))}
          </div>
          {q.trim() && !matches.some((z) => z.name.toLowerCase() === q.trim().toLowerCase()) && (
            <button onClick={addSponsor} className={`${btn} w-full`}>+ Add “{q.trim()}”</button>
          )}
          <Field label="Pledge (KES, or a percent like 50%)">
            <input value={f.amount} onChange={(e) => set({ amount: e.target.value })} className={inp} />
          </Field>
          <input value={f.reason} onChange={(e) => set({ reason: e.target.value })} placeholder="Note (optional)" className={inp} />
          <button onClick={saveExternal} disabled={busy || !f.sponsorId || !f.amount} className={`${btnO} w-full`}>Save sponsorship</button>
        </>
      )}

      {tab === "internal" && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {[["full", "Full fees"], ["percent", "Percentage"], ["fixed", "Fixed / term"]].map(([k, l]) => (
              <button key={k} onClick={() => set({ cover: k, value: "" })} className={chip(f.cover === k)}>{l}</button>
            ))}
          </div>
          {f.cover !== "full" && (
            <input type="number" min="1" value={f.value} onChange={(e) => set({ value: e.target.value })}
              placeholder={f.cover === "percent" ? "Percent" : "KES per term"} className={inp} />
          )}
          <Field label="Starts"><TermSelect periods={periods} value={f.from} onChange={(from) => set({ from })} /></Field>
          <Field label="Lasts">
            <select value={f.mode} onChange={(e) => set({ mode: e.target.value })} className={inp}>
              <option value="open">Until the student leaves</option>
              <option value="term">One term</option>
              <option value="terms">A number of terms</option>
              <option value="until">Until a chosen term</option>
            </select>
          </Field>
          {f.mode === "terms" && <input type="number" min="1" value={f.count} onChange={(e) => set({ count: e.target.value })} className={inp} />}
          {f.mode === "until" && (
            <select value={f.until} onChange={(e) => set({ until: e.target.value })} className={inp}>
              <option value="">Choose the last term</option>
              {periods.map((p) => <option key={pack(p)} value={pack(p)}>{label(p)}</option>)}
            </select>
          )}
          <input type="number" min="1" value={f.totalCap} onChange={(e) => set({ totalCap: e.target.value })} placeholder="Overall cap in KES (optional)" className={inp} />
          {[...extras].map(([id, name]) => (
            <label key={id} className="flex gap-2">
              <input type="checkbox" checked={f.extras.includes(id)}
                onChange={(e) => set({ extras: e.target.checked ? [...f.extras, id] : f.extras.filter((v) => v !== id) })} />
              Also cover {name}
            </label>
          ))}
          <label className="flex gap-2">
            <input type="checkbox" checked={f.arrears} onChange={(e) => set({ arrears: e.target.checked })} />
            Also cover unpaid arrears
          </label>
          <input value={f.reason} onChange={(e) => set({ reason: e.target.value })} placeholder="Reason" className={inp} />

          {preview && (
            <div className="rounded-lg bg-slate-50 p-2.5 space-y-1">
              {!preview.length && <p>No invoices yet. Cover applies when terms are billed.</p>}
              {preview.map((t) => (
                <p key={pack(t)} className="flex justify-between gap-2">
                  <span>{label(t)}</span><span>School <b>{kes(t.covered)}</b> · Due <b>{kes(t.parentPays)}</b></span>
                </p>
              ))}
            </div>
          )}
          <button disabled={busy || !history} className={`${btnO} w-full`}
            onClick={preview ? () => run(() => API.put(`/fees/sponsorship/${s.id}`, internal())) : review}>
            {preview ? "Confirm and save" : "Preview"}
          </button>
        </>
      )}

      {tab === "history" && (
        <div className="space-y-2">
          {!records.length && <p className="text-slate-400">No sponsorship yet</p>}
          {records.map((r) => (
            <div key={r.id} className="rounded-lg border border-slate-200 p-2.5 space-y-1">
              <div className="flex justify-between gap-2">
                <b>{r.type === "external" ? r.sponsor : r.cover === "full" ? "School: full fees" : r.cover === "percent" ? `School: ${r.value}%` : `School: ${kes(r.value)} a term`}</b>
                <Badge>{r.status}</Badge>
              </div>
              <p className="text-slate-500">
                From {label(r.startsAt) || "start"}
                {r.endsAt?.academicYear ? ` through ${label(r.endsAt)}` : ""}
                {r.stoppedAt?.academicYear ? ` · stopped from ${label(r.stoppedAt)}` : ""}
                {r.status === "active" && r.endsAt?.academicYear === history.current.academicYear && r.endsAt?.term === history.current.term ? " · ends this term" : ""}
              </p>
              <p className="text-slate-500">Set by {r.setBy || "—"} on {new Date(r.setAt).toLocaleDateString()}{r.reason ? ` · ${r.reason}` : ""}</p>
              {r.closeReason && <p className="text-slate-500">Closed by {r.closedBy || "system"}: {r.closeReason}</p>}
              {r.type === "internal" && <p>Covered {kes(r.covered)}{r.totalCap ? ` of ${kes(r.totalCap)} cap` : ""}</p>}
              {r.terms.map((t) => <p key={pack(t)} className="flex justify-between"><span>{label(t)}</span><span>{kes(t.amount)}</span></p>)}
            </div>
          ))}
        </div>
      )}

      {tab !== "history" && (live || paused) && (
        <div className="border-t border-slate-200 pt-3 space-y-2">
          <p className="font-semibold">{live ? "Pause or stop" : "Resume paused sponsorship"}</p>
          <TermSelect periods={periods} value={stop.from} onChange={(from) => setStop((x) => ({ ...x, from }))} />
          <input value={stop.reason} onChange={(e) => setStop((x) => ({ ...x, reason: e.target.value }))} placeholder="Reason" className={inp} />
          {live ? (
            <div className="grid grid-cols-2 gap-2">
              <button disabled={busy} onClick={() => end("paused")} className={btn}>Pause</button>
              <button disabled={busy} onClick={() => end("stopped")} className={`${btn} text-red-600`}>Stop</button>
            </div>
          ) : (
            <button disabled={busy} onClick={resume} className={`${btn} w-full`}>Resume</button>
          )}
        </div>
      )}
    </Modal>
  );
}
