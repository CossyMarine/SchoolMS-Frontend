// src/components/admin/FeesTab.jsx
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";

const card = "bg-white rounded-xl border border-slate-200";
const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";
const field =
  "px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500";

const kes = (n) => `KES ${Math.round(n || 0).toLocaleString()}`;

const VIEWS = [
  ["arrears", "Arrears", "fa-hourglass-half"],
  ["payment", "Record payment", "fa-money-bill-wave"],
  ["invoices", "Generate invoices", "fa-file-invoice"],
];

export default function FeesTab() {
  const [view, setView] = useState("arrears");
  const [classes, setClasses] = useState([]);
  const [school, setSchool] = useState(null);
  const [summary, setSummary] = useState([]);
  const [arrears, setArrears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payTarget, setPayTarget] = useState(null); // student chosen from the arrears list

  const load = async () => {
    const [c, s, sum, arr] = await Promise.allSettled([
      API.get("/classes"),
      API.get("/school-config"),
      API.get("/fees/summary-by-class"),
      API.get("/fees/arrears"),
    ]);
    if (c.status === "fulfilled") setClasses(c.value.data.classes);
    if (s.status === "fulfilled") setSchool(s.value.data.school);
    if (sum.status === "fulfilled") setSummary(sum.value.data.summary || []);
    else toast.error("Failed to load fee summary");
    if (arr.status === "fulfilled") setArrears(arr.value.data.arrears || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const totals = useMemo(() => {
    const collected = summary.reduce((a, r) => a + (r.collected || 0), 0);
    const owed = summary.reduce((a, r) => a + (r.arrears || 0), 0);
    const billed = collected + owed;
    return { collected, owed, billed, rate: billed ? Math.round((collected / billed) * 100) : 0 };
  }, [summary]);

  const startPayment = (row) => {
    setPayTarget({
      _id: row.studentId,
      name: row.name,
      admissionNumber: row.admissionNumber,
      className: row.className,
    });
    setView("payment");
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Fees &amp; Arrears</h2>
        <p className="text-xs text-slate-500">Invoices, payments and who still owes</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Billed" value={kes(totals.billed)} />
        <Kpi label="Collected" value={kes(totals.collected)} tone="text-emerald-600" />
        <Kpi label="Arrears" value={kes(totals.owed)} tone="text-red-600" />
        <Kpi label="Collection rate" value={`${totals.rate}%`} />
      </div>

      <div className="flex gap-1 border-b border-slate-200 overflow-x-auto print:hidden">
        {VIEWS.map(([key, label, icon]) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 -mb-px whitespace-nowrap ${
              view === key
                ? "border-orange-500 text-orange-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <i className={`fa-solid ${icon}`} />
            {label}
          </button>
        ))}
      </div>

      {view === "arrears" && (
        <ArrearsView
          loading={loading}
          arrears={arrears}
          summary={summary}
          classes={classes}
          onPay={startPayment}
        />
      )}
      {view === "payment" && (
        <PaymentView
          key={payTarget?._id || "none"}
          initialStudent={payTarget}
          onChanged={load}
        />
      )}
      {view === "invoices" && (
        <InvoicesView classes={classes} school={school} onGenerated={load} />
      )}
    </div>
  );
}

function Kpi({ label, value, tone = "" }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-[11px] font-semibold text-slate-500 uppercase">{label}</p>
      <h3 className={`text-xl md:text-2xl font-bold mt-1 ${tone}`}>{value}</h3>
    </div>
  );
}

/* ------------------------------ arrears ------------------------------ */

function ArrearsView({ loading, arrears, summary, classes, onPay }) {
  const [search, setSearch] = useState("");
  const [className, setClassName] = useState("ALL");

  const rows = useMemo(() => {
    const q = search.toLowerCase().trim();
    return arrears.filter((r) => {
      if (className !== "ALL" && r.className !== className) return false;
      return !q || r.name.toLowerCase().includes(q) || r.admissionNumber.toLowerCase().includes(q);
    });
  }, [arrears, search, className]);

  return (
    <div className="space-y-5">
      <div className={`${card} overflow-hidden`}>
        <div className="p-3 flex flex-wrap gap-2 items-center border-b border-slate-200">
          <h3 className="font-bold text-sm px-2 mr-auto">
            Outstanding balances <span className="text-slate-400 font-normal">({rows.length})</span>
          </h3>
          <div className="relative w-full sm:w-60">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or adm no..." className={`${field} w-full pl-9`} />
          </div>
          <select value={className} onChange={(e) => setClassName(e.target.value)} className={field}>
            <option value="ALL">All classes</option>
            {classes.map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Adm no.</th>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Class</th>
                <th className="px-5 py-3 w-40">Paid</th>
                <th className="px-5 py-3">Balance</th>
                <th className="px-5 py-3 text-right print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 text-sm">
                    <i className="fa-solid fa-circle-check text-2xl text-emerald-300 mb-2 block" />
                    {arrears.length === 0 ? "No outstanding balances." : "No students match your filters."}
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const pct = r.billed ? Math.round((r.paid / r.billed) * 100) : 0;
                  return (
                    <tr key={r.studentId} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-mono font-semibold">{r.admissionNumber}</td>
                      <td className="px-5 py-3 font-semibold">{r.name}</td>
                      <td className="px-5 py-3 whitespace-nowrap">{r.className}{r.stream ? ` ${r.stream}` : ""}</td>
                      <td className="px-5 py-3">
                        <div className="flex justify-between text-[11px] mb-1">
                          <span>{kes(r.paid)}</span><span className="text-slate-500">{pct}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, pct)}%` }} />
                        </div>
                      </td>
                      <td className="px-5 py-3 font-bold text-red-600 whitespace-nowrap">{kes(r.balance)}</td>
                      <td className="px-5 py-3 text-right print:hidden">
                        <button
                          onClick={() => onPay(r)}
                          className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-semibold rounded-lg"
                        >
                          Record payment
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className={`${card} overflow-x-auto`}>
        <div className="px-5 py-4">
          <h3 className="font-bold text-sm">Collection by class</h3>
          <p className="text-xs text-slate-500">All terms invoiced so far</p>
        </div>
        <table className="w-full text-left text-xs whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-5 py-2.5">Class</th>
              <th className="px-5 py-2.5 w-52">Collected</th>
              <th className="px-5 py-2.5">Arrears</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {summary.length === 0 ? (
              <tr><td colSpan={3} className="px-5 py-8 text-center text-slate-400">No invoices generated yet</td></tr>
            ) : (
              summary.map((s) => {
                const billed = s.collected + s.arrears;
                const pct = billed ? Math.round((s.collected / billed) * 100) : 0;
                return (
                  <tr key={s.name} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold">{s.name}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-between text-[11px] mb-1">
                        <span>{kes(s.collected)}</span><span className="text-slate-500">{pct}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className={`px-5 py-3 font-semibold ${s.arrears > 0 ? "text-red-600" : "text-slate-500"}`}>{kes(s.arrears)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------ payments ------------------------------ */

function PaymentView({ initialStudent, onChanged }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [student, setStudent] = useState(initialStudent || null);
  const [statement, setStatement] = useState(null);

  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("mpesa");
  const [reference, setReference] = useState("");
  const [recording, setRecording] = useState(false);

  const [reversing, setReversing] = useState(null); // payment being reversed
  const [reason, setReason] = useState("");
  const [reversingBusy, setReversingBusy] = useState(false);

  const loadStatement = async (id) => {
    try {
      const res = await API.get(`/fees/student/${id}`);
      setStatement(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load statement");
    }
  };

  useEffect(() => {
    if (student?._id) loadStatement(student._id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?._id]);

  const search = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await API.get("/students", { params: { search: query.trim() } });
      const list = res.data.students.slice(0, 6).map((s) => ({
        _id: s._id,
        name: `${s.firstName} ${s.lastName}`,
        admissionNumber: s.admissionNumber,
        className: s.class?.name,
      }));
      if (list.length === 0) toast.error("No student found");
      if (list.length === 1) { setStudent(list[0]); setResults([]); }
      else setResults(list);
    } catch (err) {
      toast.error(err.response?.data?.message || "Search failed");
    } finally {
      setSearching(false);
    }
  };

  const pick = (s) => {
    setStudent(s);
    setResults([]);
    setStatement(null);
  };

  const record = async (e) => {
    e.preventDefault();
    const value = Number(amount);
    if (!value || value <= 0) return toast.error("Enter a valid amount");
    setRecording(true);
    try {
      const res = await API.post("/fees/payments", {
        studentId: student._id,
        amount: value,
        method,
        reference: reference.trim() || undefined,
      });
      toast.success(`Payment recorded — receipt ${res.data.payment.receiptNumber}`);
      if (res.data.unallocatedBalance > 0) {
        toast.warn(`${kes(res.data.unallocatedBalance)} was more than the student owes and was not applied to any invoice.`, { autoClose: 8000 });
      }
      setAmount(""); setReference("");
      loadStatement(student._id);
      onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Payment failed");
    } finally {
      setRecording(false);
    }
  };

  const reverse = async () => {
    if (!reason.trim()) return toast.error("A reason is required");
    setReversingBusy(true);
    try {
      await API.post(`/fees/payments/${reversing._id}/reverse`, { reason: reason.trim() });
      toast.success("Payment reversed");
      setReversing(null); setReason("");
      loadStatement(student._id);
      onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to reverse payment");
    } finally {
      setReversingBusy(false);
    }
  };

  const balance = statement?.invoices.reduce((s, i) => s + i.balance, 0) || 0;

  return (
    <div className="space-y-5">
      <div className={`${card} p-5`}>
        <h3 className="font-bold text-sm mb-3">Find a student</h3>
        <form onSubmit={search} className="flex gap-2">
          <div className="relative flex-1">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Admission number or name..."
              className={`${field} w-full pl-9`}
            />
          </div>
          <button disabled={searching} className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg disabled:opacity-60">
            {searching ? "Searching…" : "Search"}
          </button>
        </form>

        {results.length > 1 && (
          <ul className="mt-3 divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {results.map((s) => (
              <li key={s._id}>
                <button onClick={() => pick(s)} className="w-full text-left px-4 py-2.5 hover:bg-orange-50 text-xs flex justify-between gap-3">
                  <span className="font-semibold">{s.name}</span>
                  <span className="text-slate-500">{s.admissionNumber} · {s.className}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {student && (
        <>
          <div className={`${card} p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-orange-100 text-orange-600 font-bold flex items-center justify-center text-xs">
                  {student.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                </div>
                <div>
                  <p className="font-bold text-sm">{student.name}</p>
                  <p className="text-xs text-slate-500">{student.admissionNumber} · {student.className}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-semibold text-slate-500 uppercase">Balance</p>
                <p className={`text-xl font-bold ${balance > 0 ? "text-red-600" : "text-emerald-600"}`}>{kes(balance)}</p>
              </div>
            </div>

            {statement && statement.invoices.length === 0 && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-4">
                This student has no invoices yet. Generate the class invoices first, otherwise a payment can't be applied.
              </p>
            )}

            <form onSubmit={record} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className={lbl}>Amount (KES)</label>
                <input type="number" min="1" required value={amount} onChange={(e) => setAmount(e.target.value)} className={inp} />
              </div>
              <div>
                <label className={lbl}>Method</label>
                <select value={method} onChange={(e) => setMethod(e.target.value)} className={inp}>
                  <option value="mpesa">M-Pesa</option>
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="cheque">Cheque</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className={lbl}>Reference</label>
                <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="M-Pesa code, cheque no." className={inp} />
              </div>
              <button disabled={recording} className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-lg disabled:opacity-60">
                {recording ? "Recording…" : "Record payment"}
              </button>
            </form>
          </div>

          {statement && (
            <div className="grid lg:grid-cols-2 gap-5">
              <div className={`${card} overflow-hidden`}>
                <div className="px-5 py-4 border-b border-slate-200"><h3 className="font-bold text-sm">Invoices</h3></div>
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr><th className="px-5 py-2.5">Term</th><th className="px-5 py-2.5">Billed</th><th className="px-5 py-2.5">Paid</th><th className="px-5 py-2.5">Balance</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {statement.invoices.length === 0 ? (
                      <tr><td colSpan={4} className="px-5 py-6 text-center text-slate-400">No invoices</td></tr>
                    ) : statement.invoices.map((i) => (
                      <tr key={i._id}>
                        <td className="px-5 py-3 font-medium">{i.term} {i.academicYear}</td>
                        <td className="px-5 py-3">{kes(i.totalExpected)}</td>
                        <td className="px-5 py-3">{kes(i.totalPaid)}</td>
                        <td className={`px-5 py-3 font-semibold ${i.balance > 0 ? "text-red-600" : "text-emerald-600"}`}>{kes(i.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={`${card} overflow-hidden`}>
                <div className="px-5 py-4 border-b border-slate-200"><h3 className="font-bold text-sm">Payments</h3></div>
                <ul className="divide-y divide-slate-100 text-xs max-h-80 overflow-y-auto">
                  {statement.payments.length === 0 ? (
                    <li className="px-5 py-6 text-center text-slate-400">No payments yet</li>
                  ) : statement.payments.map((p) => (
                    <li key={p._id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold">{p.receiptNumber} · {kes(p.amount)}</p>
                        <p className="text-[11px] text-slate-500 capitalize">
                          {p.method}{p.reference ? ` · ${p.reference}` : ""} · {new Date(p.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      {isAdmin && (
                        <button onClick={() => setReversing(p)} className="text-[11px] font-semibold text-slate-500 hover:text-red-600 shrink-0">
                          Reverse
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>
      )}

      {reversing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 border border-slate-200 shadow-xl space-y-4">
            <div>
              <h3 className="text-lg font-bold">Reverse payment</h3>
              <p className="text-xs text-slate-500">
                {reversing.receiptNumber} · {kes(reversing.amount)}. The invoices owed go back up and the payment stays on record as reversed.
              </p>
            </div>
            <div>
              <label className={lbl}>Reason</label>
              <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={inp} placeholder="e.g. Wrong student, duplicate entry" />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => { setReversing(null); setReason(""); }} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">Cancel</button>
              <button onClick={reverse} disabled={reversingBusy} className="px-4 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-lg disabled:opacity-60">
                {reversingBusy ? "Reversing…" : "Reverse payment"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------ invoices ------------------------------ */

function InvoicesView({ classes, school, onGenerated }) {
  const years = school?.academicYears || [];
  const feeTypes = school?.feeTypes || [];
  const currentYear = years.find((y) => y.isCurrent)?.year || years[0]?.year || "";

  const [classId, setClassId] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [term, setTerm] = useState("");
  const [selected, setSelected] = useState({}); // feeTypeId -> amount
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!academicYear && currentYear) setAcademicYear(currentYear);
  }, [currentYear, academicYear]);

  const terms = years.find((y) => y.year === academicYear)?.terms || [];

  const toggle = (id) =>
    setSelected((prev) => {
      const next = { ...prev };
      if (id in next) delete next[id];
      else next[id] = "";
      return next;
    });

  const generate = async (e) => {
    e.preventDefault();
    const ids = Object.keys(selected);
    if (!classId || !academicYear || !term || ids.length === 0) {
      return toast.error("Choose a class, year, term and at least one fee type");
    }
    if (ids.some((id) => !(Number(selected[id]) > 0))) {
      return toast.error("Enter an amount greater than 0 for each selected fee type");
    }
    const amounts = Object.fromEntries(ids.map((id) => [id, Number(selected[id])]));

    setGenerating(true);
    try {
      const res = await API.post("/fees/generate-invoices", {
        classId, academicYear, term, feeTypeIds: ids, amounts,
      });
      toast.success(res.data.message || "Invoices generated");
      setSelected({});
      onGenerated();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to generate invoices");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <form onSubmit={generate} className={`${card} p-5 space-y-5 max-w-3xl`}>
      <div>
        <h3 className="font-bold text-sm">Generate term invoices</h3>
        <p className="text-xs text-slate-500">
          Creates an invoice for every active student in the class. Running it again only adds fee types a student doesn't have yet; amounts already invoiced don't change.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className={lbl}>Class</label>
          <select required value={classId} onChange={(e) => setClassId(e.target.value)} className={inp}>
            <option value="">Select class…</option>
            {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className={lbl}>Academic year</label>
          {years.length ? (
            <select required value={academicYear} onChange={(e) => { setAcademicYear(e.target.value); setTerm(""); }} className={inp}>
              {years.map((y) => <option key={y._id} value={y.year}>{y.year}</option>)}
            </select>
          ) : (
            <input required value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} placeholder="e.g. 2026" className={inp} />
          )}
        </div>
        <div>
          <label className={lbl}>Term</label>
          {terms.length ? (
            <select required value={term} onChange={(e) => setTerm(e.target.value)} className={inp}>
              <option value="">Select term…</option>
              {terms.map((t) => <option key={t._id} value={t.name}>{t.name}</option>)}
            </select>
          ) : (
            <input required value={term} onChange={(e) => setTerm(e.target.value)} placeholder="e.g. Term 2" className={inp} />
          )}
        </div>
      </div>

      <div>
        <p className="text-[11px] font-bold uppercase text-slate-600 mb-2">Fee types</p>
        {feeTypes.length === 0 ? (
          <p className="text-xs text-slate-400">No fee types configured yet — add them in school settings first.</p>
        ) : (
          <div className="space-y-2">
            {feeTypes.map((ft) => {
              const on = ft._id in selected;
              return (
                <div key={ft._id} className={`flex items-center gap-3 px-3 py-2 rounded-lg border ${on ? "border-orange-300 bg-orange-50/50" : "border-slate-200"}`}>
                  <input type="checkbox" className="accent-orange-500" checked={on} onChange={() => toggle(ft._id)} />
                  <span className="text-xs font-medium flex-1">{ft.name}</span>
                  {on && (
                    <input
                      type="number"
                      min="1"
                      placeholder="Amount (KES)"
                      value={selected[ft._id]}
                      onChange={(e) => setSelected((prev) => ({ ...prev, [ft._id]: e.target.value }))}
                      className="w-36 px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex justify-end pt-3 border-t border-slate-200">
        <button disabled={generating} className="px-5 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-lg disabled:opacity-60">
          {generating ? "Generating…" : "Generate invoices"}
        </button>
      </div>
    </form>
  );
}
