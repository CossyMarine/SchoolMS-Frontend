// src/components/admin/fees/PayModal.jsx — school fees or one extra charge, bursaries, sponsorship
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { printHTML, receiptHTML } from "../../../utils/printDoc";
import { btn, btnO, inp, kes, errMsg, todayISO, METHOD_LABEL, Field, Modal } from "./shared";
import SponsorshipPay from "./SponsorshipPay";

const TYPES = [
  ["payment", "Parent payment", "fa-money-bill-wave"],
  ["bursary", "Bursary", "fa-landmark"],
  ["sponsorship", "Sponsorship", "fa-handshake"],
];
const METHODS = ["mpesa", "cash", "bank", "cheque", "other"];
const chip = (on) =>
  `rounded-xl border px-3 py-2 font-semibold transition ${on ? "border-orange-500 bg-orange-50 text-orange-700" : "border-slate-200 bg-white hover:border-orange-300"}`;
const whole = (n) => Math.max(0, Math.round(n || 0));
const dueFor = (s, type) => whole(type === "payment" ? s.parentDue : s.dueNow);
const yearFor = (s, type) => (type === "payment" ? whole(s.parentDue) + whole(s.restOfYear) : whole(s.balance));
const classOf = (s) => `${s.className}${s.stream ? ` ${s.stream}` : ""}`;
const newRequestId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export default function PayModal({ students, sponsors, student, school, onClose, onSaved, onGrant }) {
  const [type, setType] = useState("payment");
  const [rows, setRows] = useState(student ? [{ id: student.id, amount: String(dueFor(student, "payment") || "") }] : []);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ method: "mpesa", date: todayISO(), reference: "", source: "", total: "" });
  const [extras, setExtras] = useState([]); // unpaid separate charges of the chosen student
  const [feeId, setFeeId] = useState(""); // "" = school fees
  const [requestId, setRequestId] = useState(newRequestId);
  const [print, setPrint] = useState(true);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const award = type === "bursary";
  const byId = new Map(students.map((s) => [s.id, s]));
  const picked = rows.map((r) => ({ ...byId.get(r.id), amount: r.amount })).filter((s) => s.id);
  const first = picked[0];
  const firstId = first?.id;
  const sum = picked.reduce((t, s) => t + (Math.round(Number(s.amount)) || 0), 0);
  const shared = award && picked.length > 1;
  const charge = award ? null : extras.find((x) => x.feeId === feeId);
  const due = charge ? charge.balance : picked.reduce((t, s) => t + dueFor(s, type), 0);
  const credit = charge ? 0 : picked.reduce((t, s) => t + Math.max(0, Number(s.amount) - yearFor(s, type)), 0);

  useEffect(() => {
    setFeeId("");
    setExtras([]);
    if (!firstId) return;
    let live = true;
    API.get(`/fees/student/${firstId}`)
      .then((res) => {
        if (!live) return;
        const map = new Map();
        for (const x of res.data.extras || []) {
          if (x.balance <= 0) continue;
          const row = map.get(x.feeId) || { feeId: x.feeId, name: x.name, balance: 0 };
          row.balance += x.balance;
          map.set(x.feeId, row);
        }
        setExtras([...map.values()]);
      })
      .catch((err) => toast.error(errMsg(err, "Couldn't load extra charges")));
    return () => { live = false; };
  }, [firstId]);

  const problem = !picked.length
    ? "Choose a student"
    : picked.some((s) => !(Number(s.amount) > 0 && Number.isInteger(Number(s.amount))))
    ? "Enter a whole amount above 0"
    : charge && Number(first.amount) > charge.balance
    ? `Only ${kes(charge.balance)} is owed on ${charge.name}`
    : shared && Number(f.total) !== sum
    ? `Student amounts (${kes(sum)}) must equal the cheque total`
    : !f.date
    ? "Choose a date"
    : "";

  const edit = (patch) => { setF((x) => ({ ...x, ...patch })); setAsking(false); };
  const change = (next) => { setRows(next); setAsking(false); };
  const setAmount = (id, amount) => change(rows.map((r) => (r.id === id ? { ...r, amount } : r)));

  const chooseTarget = (id) => {
    setFeeId(id);
    setRequestId(newRequestId());
    const x = extras.find((e) => e.feeId === id);
    setAmount(first.id, String((x ? x.balance : dueFor(first, type)) || ""));
  };

  const switchType = (next) => {
    setType(next);
    setFeeId("");
    change(rows.slice(0, 1).map((r) => ({ ...r, amount: String(dueFor(byId.get(r.id), next) || "") })));
    setAdding(false);
    setQ("");
  };

  const pick = (s) => {
    change([...(adding ? rows : []), { id: s.id, amount: String(dueFor(s, type) || "") }]);
    setRequestId(newRequestId());
    setAdding(false);
    setQ("");
  };

  const term = q.trim().toLowerCase();
  const matches = students
    .filter((s) => !rows.some((r) => r.id === s.id) && `${s.admissionNumber} ${s.name} ${s.className}`.toLowerCase().includes(term))
    .filter((s) => term || dueFor(s, type) > 0)
    .slice(0, 8);

  const receipt = (s, extra, balanceLabel, balance) =>
    printHTML(
      receiptHTML({
        school,
        p: {
          date: f.date, amount: Number(s.amount), status: "completed", sponsor: null, recordedBy: "",
          student: { admissionNumber: s.admissionNumber, name: s.name, className: classOf(s) },
          ...extra,
        },
        balanceLabel,
        balance: Math.max(0, balance),
      })
    );

  const save = async () => {
    setBusy(true);
    try {
      const reference = f.reference.trim() || undefined;
      if (award) {
        const source = f.source.trim() || undefined;
        const res = await API.post("/fees/bursaries", {
          type, source, reference, paymentDate: f.date,
          total: shared ? Number(f.total) : sum,
          rows: picked.map((s) => ({ studentId: s.id, amount: Number(s.amount) })),
        });
        toast.success(`${METHOD_LABEL[type]} recorded`);
        if (print && !shared) {
          receipt(first, { receiptNumber: res.data.receipts?.[0], method: type, reference: [source, reference].filter(Boolean).join(" · ") },
            "School fees balance", first.balance - Number(first.amount));
        }
      } else {
        const res = await API.post("/fees/payments", {
          studentId: first.id, amount: Number(first.amount), method: f.method, reference, paymentDate: f.date,
          feeId: charge?.feeId, requestId,
        });
        const p = res.data.payment;
        toast.success(res.data.duplicate ? `Already recorded: ${p.receiptNumber}` : `Receipt ${p.receiptNumber} issued`);
        if (print) {
          receipt(first, { receiptNumber: p.receiptNumber, method: p.method, reference: p.reference },
            charge ? `Balance on ${charge.name}` : "School fees balance",
            (charge ? charge.balance : first.balance) - Number(first.amount));
        }
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err, "It was not saved"));
      setAsking(false);
    } finally {
      setBusy(false);
    }
  };

  const tabs = (
    <div className="grid grid-cols-3 gap-2">
      {TYPES.map(([key, label, icon]) => (
        <button key={key} type="button" onClick={() => switchType(key)} className={`${chip(type === key)} flex flex-col items-center gap-1 py-3`}>
          <i className={`fa-solid ${icon} text-base`} />
          {label}
        </button>
      ))}
    </div>
  );

  if (type === "sponsorship") {
    return (
      <Modal title="Sponsorship" subtitle="Sponsor payments and school cover" onClose={onClose} wide>
        {tabs}
        <SponsorshipPay students={students} sponsors={sponsors} student={student}
          onClose={onClose} onSaved={onSaved} onGrant={onGrant} />
      </Modal>
    );
  }

  const shortcuts = first
    ? charge
      ? [["Full", charge.balance]]
      : [["Due now", dueFor(first, type)], ["Whole year", yearFor(first, type)], ["Arrears", whole(first.arrears)]]
    : [];

  return (
    <Modal title="Record payment" onClose={onClose} wide>
      {tabs}

      {(!picked.length || adding) && (
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, admission number or class"
            className={`${inp} !border-0 !border-b !rounded-none !py-3`} />
          <div className="max-h-52 overflow-y-auto">
            {!matches.length && <p className="p-3 text-slate-400">No matching student</p>}
            {matches.map((s) => (
              <button key={s.id} type="button" onClick={() => pick(s)}
                className="w-full flex justify-between gap-2 px-3 py-2 text-left hover:bg-orange-50">
                <span><b>{s.name}</b><span className="block text-slate-500">{s.admissionNumber} · {classOf(s)}</span></span>
                <span className="font-semibold">{dueFor(s, type) ? kes(dueFor(s, type)) : "Nothing due"}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {first && !shared && (
        <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-3 space-y-3">
          <div className="flex justify-between gap-2">
            <div>
              <p className="text-sm font-bold">{first.name}</p>
              <p className="text-slate-500">{first.admissionNumber} · {classOf(first)}</p>
            </div>
            <button type="button" onClick={() => change([])} className="font-semibold text-orange-600">Change</button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[["Due now", first.dueNow], ["Rest of year", first.restOfYear], ["Extras", first.extrasDue]].map(([label, v]) => (
              <div key={label} className="rounded-lg bg-white border border-slate-200 p-2">
                <p className="text-[10px] uppercase font-semibold text-slate-500">{label}</p>
                <p className="font-bold">{kes(v || 0)}</p>
              </div>
            ))}
          </div>
          {first.sponsor && <p className="text-blue-700">Sponsor covers {kes(first.pledge)}. Parent owes {kes(first.parentDue)} now.</p>}
        </div>
      )}

      {first && (
        <>
          {!award && extras.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-slate-500 mb-1">Paying for</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => chooseTarget("")} className={chip(!feeId)}>School fees</button>
                {extras.map((x) => (
                  <button key={x.feeId} type="button" onClick={() => chooseTarget(x.feeId)} className={chip(feeId === x.feeId)}>
                    {x.name} · {kes(x.balance)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!shared ? (
            <div>
              <Field label="Amount (KES)">
                <input type="number" min="1" inputMode="numeric" value={first.amount} onChange={(e) => setAmount(first.id, e.target.value)} className={`${inp} !text-lg !font-bold`} />
              </Field>
              <div className="flex flex-wrap gap-2 mt-2">
                {shortcuts.filter(([, v]) => v > 0).map(([label, v]) => (
                  <button key={label} type="button" onClick={() => setAmount(first.id, String(v))} className={chip(Number(first.amount) === v)}>
                    {label} · {kes(v)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {picked.map((s) => (
                <div key={s.id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold truncate">{s.name}</p>
                    <p className="text-slate-500">owes {kes(s.balance)}</p>
                  </div>
                  <input type="number" min="1" aria-label={`Amount for ${s.name}`} value={s.amount} onChange={(e) => setAmount(s.id, e.target.value)} className={`${inp} !w-28`} />
                  <button type="button" aria-label={`Remove ${s.name}`} onClick={() => change(rows.filter((r) => r.id !== s.id))} className="text-slate-400 px-1">
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              ))}
              <Field label="Cheque total (KES)">
                <input type="number" min="1" value={f.total} onChange={(e) => edit({ total: e.target.value })} className={inp} />
              </Field>
            </div>
          )}

          {award && !adding && (
            <button type="button" onClick={() => setAdding(true)} className="font-semibold text-orange-600">+ Share with another student</button>
          )}

          {!award && (
            <div>
              <p className="text-[11px] font-semibold text-slate-500 mb-1">Method</p>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {METHODS.map((m) => (
                  <button key={m} type="button" onClick={() => edit({ method: m })} className={chip(f.method === m)}>{METHOD_LABEL[m]}</button>
                ))}
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            {award && (
              <Field label="Bursary provider" className="sm:col-span-2">
                <input value={f.source} maxLength={80} onChange={(e) => edit({ source: e.target.value })} placeholder="e.g. CDF, County" className={inp} />
              </Field>
            )}
            <Field label={award ? "Cheque / award reference" : "Reference"}>
              <input value={f.reference} maxLength={60} onChange={(e) => edit({ reference: e.target.value })}
                placeholder={award ? "Cheque or letter number" : "M-Pesa code, slip no..."} className={inp} />
            </Field>
            <Field label="Date">
              <input type="date" value={f.date} max={todayISO()} onChange={(e) => edit({ date: e.target.value })} className={inp} />
            </Field>
          </div>

          <div className="rounded-xl bg-slate-900 text-white p-3 grid grid-cols-3 gap-2 text-center">
            {[["Due now", due], ["Recording", sum], ["Left due", Math.max(0, due - sum)]].map(([label, v]) => (
              <div key={label}>
                <p className="text-[10px] uppercase text-slate-400">{label}</p>
                <p className="font-bold">{kes(v)}</p>
              </div>
            ))}
          </div>
          {credit > 0 && <p className="font-semibold text-emerald-700">{kes(credit)} is above the whole year and will be kept as credit.</p>}

          {!shared && (
            <label className="flex items-center gap-2">
              <input type="checkbox" className="accent-orange-500" checked={print} onChange={(e) => setPrint(e.target.checked)} />
              Print receipt after saving
            </label>
          )}
        </>
      )}

      {first && problem && <p className="font-semibold text-red-600">{problem}</p>}

      {asking ? (
        <div className="rounded-xl border border-orange-300 bg-orange-50 p-3 space-y-2">
          <p className="font-semibold">
            Record {kes(sum)} {award ? "bursary" : "payment"} for {shared ? `${picked.length} students` : first.name}
            {charge ? ` (${charge.name})` : ""}?
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={busy} className={btnO}>{busy ? "Saving…" : "Confirm"}</button>
            <button type="button" onClick={() => setAsking(false)} disabled={busy} className={btn}>Back</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} disabled={!!problem} className={`${btnO} w-full !py-3`}>
          Review {award ? "bursary" : "payment"}
        </button>
      )}
    </Modal>
  );
}
