// src/components/admin/fees/FeeSetupView.jsx — the Fee Setup tab
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { card, btn, btnO, inp, kes, errMsg, Badge } from "./shared";
import FeeFormModal from "./FeeFormModal";
import ReasonDialog from "./ReasonDialog";
import { BillingModal, FeeStudentsModal, FeeHistoryModal, periodsOf } from "./FeeSetupModals";
import { exportFees, feeTemplate, parseFeeFile, overridesTemplate, parseOverridesFile } from "./feeExcel";

const FREQ = { term: "Per term", month: "Monthly", year: "Once a year" };
const CHIPS = [["all", "All"], ["active", "Active"], ["disabled", "Disabled"], ["optional", "Optional"], ["year", "This year only"]];

export default function FeeSetupView({ school, classes, canEdit, open, onChanged, refreshKey }) {
  const [list, setList] = useState(null);
  const [q, setQ] = useState("");
  const [chip, setChip] = useState("all");
  const [modal, setModal] = useState(null); // { type, fee?, category? }
  const [busy, setBusy] = useState("");
  const feeFile = useRef(null);
  const ovFile = useRef(null);

  const { periods } = useMemo(() => periodsOf(school), [school]);
  const termNames = useMemo(() => {
    const cur = periods.find((p) => p.yearIsCurrent)?.year;
    return periods.filter((p) => p.year === cur).map((p) => p.term);
  }, [periods]);

  const load = useCallback(async () => {
    try {
      setList((await API.get("/fees/structures", { timeout: 30000 })).data.structures);
    } catch (e) {
      toast.error(errMsg(e, "Failed to load fees"));
      setList([]);
    }
  }, []);
  useEffect(() => { load(); }, [load, refreshKey]);

  const changed = () => { load(); onChanged(); };
  const close = () => setModal(null);

  const shown = (list || []).filter((f) => {
    if (q && !f.name.toLowerCase().includes(q.trim().toLowerCase())) return false;
    if (chip === "active") return f.status === "active";
    if (chip === "disabled") return f.status === "disabled";
    if (chip === "optional") return f.optional;
    if (chip === "year") return !f.isDefault;
    return true;
  });

  const [ask, setAsk] = useState(null); // { type: "disable" | "delete", fee }

  const run = async (request, done) => {
    try {
      await request();
      toast.success(done);
      changed();
      return true;
    } catch (e) {
      toast.error(errMsg(e, "Failed"));
      return false;
    }
  };
  const setStatus = (f, status, reason = "") =>
    run(() => API.patch(`/fees/structures/${f.id}/status`, { status, reason }), status === "active" ? "Fee enabled" : "Fee disabled");
  const toggleStatus = (f) => (f.status === "active" ? setAsk({ type: "disable", fee: f }) : setStatus(f, "active"));

  const doImport = (parse, url) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("import");
    try {
      const rows = await parse(file);
      if (!rows.length) return toast.info("No rows found in that file");
      const res = await API.post(url, { rows }, { timeout: 180000 });
      open({ type: "importResult", result: res.data });
      changed();
    } catch (err) {
      toast.error(errMsg(err, "Import failed"));
    } finally {
      setBusy("");
    }
  };

  const Section = ({ title, hint, items }) =>
    items.length === 0 ? null : (
      <div className="space-y-2">
        <div><h3 className="font-bold text-sm">{title}</h3><p className="text-[11px] text-slate-500">{hint}</p></div>
        <div className="grid lg:grid-cols-2 gap-3">
          {items.map((f) => (
            <FeeCard key={f.id} f={f} canEdit={canEdit}
              onEdit={() => setModal({ type: "form", fee: f })} onToggle={() => toggleStatus(f)} onDelete={() => setAsk({ type: "delete", fee: f })}
              onStudents={() => setModal({ type: "students", fee: f })} onHistory={() => setModal({ type: "history", fee: f })} />
          ))}
        </div>
      </div>
    );

  return (
    <div className="space-y-4">
      <div className={`${card} p-4 flex flex-wrap items-center gap-2 print:hidden`}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search fees…" className={`${inp} max-w-xs`} />
        <div className="flex flex-wrap gap-1.5">
          {CHIPS.map(([k, l]) => (
            <button key={k} onClick={() => setChip(k)} className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${chip === k ? "bg-slate-800 border-slate-800 text-white" : "border-slate-300 bg-white hover:bg-slate-50"}`}>{l}</button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <details className="relative">
            <summary className={`${btn} list-none cursor-pointer`}><i className="fa-solid fa-file-excel text-orange-500 mr-1" />Excel</summary>
            <div className="absolute right-0 z-20 mt-1 w-56 bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-xs">
              <button className="w-full text-left px-3 py-2 hover:bg-slate-50" onClick={() => exportFees(list || [], termNames)}>Export fees</button>
              {canEdit && <>
                <button className="w-full text-left px-3 py-2 hover:bg-slate-50" disabled={busy} onClick={() => feeFile.current?.click()}>Import fees</button>
                <button className="w-full text-left px-3 py-2 hover:bg-slate-50" onClick={() => feeTemplate(termNames)}>Fees template</button>
                <button className="w-full text-left px-3 py-2 hover:bg-slate-50 border-t border-slate-100" disabled={busy} onClick={() => ovFile.current?.click()}>Import exclusions / opt-ins</button>
                <button className="w-full text-left px-3 py-2 hover:bg-slate-50" onClick={overridesTemplate}>Exceptions template</button>
              </>}
            </div>
          </details>
          {canEdit && <>
            <button onClick={() => setModal({ type: "billing" })} className={btn}><i className="fa-solid fa-file-invoice text-orange-500 mr-1" />Bill term</button>
            <button onClick={() => setModal({ type: "form", category: "extra" })} className={btn}><i className="fa-solid fa-plus mr-1" />Extra charge</button>
            <button onClick={() => setModal({ type: "form", category: "core" })} className={btnO}><i className="fa-solid fa-plus mr-1" />School fee</button>
          </>}
        </div>
        <input ref={feeFile} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={doImport((f) => parseFeeFile(f, termNames), "/fees/structures/import")} />
        <input ref={ovFile} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={doImport(parseOverridesFile, "/fees/overrides/import")} />
      </div>

      {list === null ? (
        <div className={`${card} p-10 text-center text-slate-400`}>Loading fees…</div>
      ) : list.length === 0 ? (
        <div className={`${card} p-10 text-center text-sm text-slate-500`}>
          <i className="fa-solid fa-receipt text-2xl text-slate-300 mb-2 block" />
          No fees set up yet. Add your main school fee first (e.g. 40,000 a year split across the terms), then any extra charges.
        </div>
      ) : shown.length === 0 ? (
        <div className={`${card} p-8 text-center text-slate-400`}>No fees match.</div>
      ) : (
        <>
          <Section title="School fees" hint="The normal fee for each class. Charged to everyone in scope unless a student is excluded." items={shown.filter((f) => f.category === "core")} />
          <Section title="Extra charges" hint="Remedial, RIM papers, tours, transport… optional or for selected classes only." items={shown.filter((f) => f.category === "extra")} />
        </>
      )}

      {modal?.type === "form" && <FeeFormModal fee={modal.fee} category={modal.category} school={school} classes={classes} onClose={close} onSaved={changed} />}
      {modal?.type === "billing" && <BillingModal school={school} onClose={close} onDone={changed} />}
      {modal?.type === "students" && <FeeStudentsModal fee={modal.fee} onClose={close} onChanged={changed} />}
      {modal?.type === "history" && <FeeHistoryModal fee={modal.fee} onClose={close} />}
      {ask && (
        <ReasonDialog
          title={`${ask.type === "delete" ? "Delete" : "Disable"} “${ask.fee.name}”?`}
          message={ask.type === "delete"
            ? `The fee leaves this list and is never billed again. Past invoices and payments stay, including ${kes(ask.fee.billed - ask.fee.collected)} still unpaid. This cannot be undone here.`
            : "It stops being billed. Invoices already issued stay as they are."}
          confirmLabel={ask.type === "delete" ? "Delete fee" : "Disable fee"}
          onConfirm={(reason) => ask.type === "delete"
            ? run(() => API.delete(`/fees/structures/${ask.fee.id}`, { data: { reason } }), "Fee deleted")
            : setStatus(ask.fee, "disabled", reason)}
          onClose={() => setAsk(null)}
        />
      )}
    </div>
  );
}

function FeeCard({ f, canEdit, onEdit, onToggle, onDelete, onStudents, onHistory }) {
  const off = f.status === "disabled";
  const rate = f.billed ? Math.round((f.collected / f.billed) * 100) : 0;
  return (
    <div className={`bg-white rounded-xl border p-4 space-y-3 ${off ? "border-slate-200 opacity-70" : "border-slate-200"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="font-bold text-sm">{f.name}{f.code && <span className="ml-2 font-mono text-[10px] text-slate-400">{f.code}</span>}</h4>
          <div className="flex flex-wrap gap-1 mt-1 text-[10px]">
            <Badge tone="bg-slate-100 text-slate-600">{FREQ[f.frequency]}</Badge>
            <Badge tone={f.isDefault ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}>{f.isDefault ? "Default · rolls over" : `${f.academicYear} only`}</Badge>
            {f.optional && <Badge tone="bg-purple-50 text-purple-700">Optional</Badge>}
            {off && <Badge tone="bg-red-50 text-red-700">Disabled</Badge>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase text-slate-500 font-semibold">{f.frequency === "month" ? "Per year" : "Annual"}</p>
          <p className="text-lg font-bold">{kes(f.yearTotal)}</p>
        </div>
      </div>

      {f.frequency === "term" ? (
        <div className="flex gap-1.5 flex-wrap">
          {f.termAmounts.map((t) => (
            <div key={t.termName} className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-center">
              <p className="text-[10px] text-slate-500">{t.termName}</p><p className="font-semibold">{kes(t.amount)}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-slate-600">{kes(f.amount)}{f.frequency === "month" ? " per month" : f.billTerm ? ` · billed in ${f.billTerm}` : " · billed in the first term"}</p>
      )}

      {f.components.length > 0 && (
        <p className="text-slate-500 text-[11px]"><b>Includes:</b> {f.components.map((c) => `${c.name} ${kes(c.amount)}`).join(" · ")}</p>
      )}
      <p className="text-[11px] text-slate-500">
        <b>Classes:</b> {f.classNames.length ? f.classNames.join(", ") : "All"} · <b>{f.inScope}</b> students
        {f.optional ? ` · ${f.optedIn} opted in` : f.excluded ? ` · ${f.excluded} excluded` : ""}
      </p>

      <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
        <span className="text-slate-500">Billed {kes(f.billed)} · collected {kes(f.collected)} ({rate}%)</span>
        <span className="space-x-3 font-semibold">
          <button onClick={onStudents} className="text-blue-600 hover:underline">{f.optional ? "Who takes it" : "Exclusions"}</button>
          <button onClick={onHistory} className="text-slate-500 hover:underline">History</button>
          {canEdit && <button onClick={onEdit} className="text-orange-600 hover:underline">Edit</button>}
          {canEdit && <button onClick={onToggle} className={off ? "text-emerald-600 hover:underline" : "text-slate-400 hover:text-red-600"}>{off ? "Enable" : "Disable"}</button>}
          {canEdit && <button onClick={onDelete} className="text-red-600 hover:underline">Delete</button>}
        </span>
      </div>
    </div>
  );
}
