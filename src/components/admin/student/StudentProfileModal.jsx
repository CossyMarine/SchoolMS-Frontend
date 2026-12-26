// src/components/admin/student/StudentProfileModal.jsx
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import LearnerExtrasModal from "./LearnerExtrasModal";

const kes = (n) => `KES ${Math.round(n || 0).toLocaleString()}`;
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
const human = (k) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const ageOf = (d) => {
  if (!d) return null;
  const b = new Date(d), n = new Date();
  const before = n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate());
  return n.getFullYear() - b.getFullYear() - (before ? 1 : 0);
};
const show = (v) => {
  if (v === true) return "Yes";
  if (v === false) return "No";
  if (Array.isArray(v)) return v.map(show).join(", ");
  if (v && typeof v === "object") return Object.entries(v).filter(([k, x]) => k !== "_id" && x).map(([k, x]) => `${human(k)}: ${show(x)}`).join("; ");
  if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDate(v);
  return v || "—";
};

const TABS = ["Overview", "Guardians", "Academics", "Fees", "Boarding", "Library", "Documents", "History"];
const btn = "px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 hover:bg-slate-50 disabled:opacity-50";
const primary = "px-4 py-2 rounded-lg text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white disabled:opacity-50";
const inp = "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-orange-500";

function Section({ title, children }) {
  return (
    <section className="mb-6">
      <h4 className="text-[11px] font-bold uppercase text-slate-500 mb-1">{title}</h4>
      <div className="divide-y divide-slate-100 text-xs">{children}</div>
    </section>
  );
}

function Row({ k, children }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <span className="text-slate-500">{k}</span>
      <span className="font-semibold text-right break-words min-w-0">{children}</span>
    </div>
  );
}

const Empty = ({ children }) => <p className="py-2.5 text-slate-400">{children}</p>;

function PortalLogin({ student }) {
  const [login, setLogin] = useState(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = `/students/${student._id}/login`;

  useEffect(() => {
    API.get(url)
      .then((res) => setLogin(res.data))
      .catch((err) => setError(err.response?.data?.message || "Couldn't load login"));
  }, [url]);

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.response?.data?.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (login.exists && !window.confirm("Reset this student's password?")) return;
    run(async () => {
      const res = await API.post(url);
      setPassword(res.data.password);
      setLogin((l) => ({ ...l, exists: true, isActive: l.exists ? l.isActive : true }));
    });
  };

  const toggle = () =>
    run(async () => {
      const res = await API.patch(url, { isActive: !login.isActive });
      setLogin((l) => ({ ...l, isActive: res.data.isActive }));
    });

  return (
    <Section title="Student portal login">
      {error && <p className="py-2 text-red-600">{error}</p>}
      {login && (
        <>
          <Row k="Status">{!login.exists ? "No login yet" : login.isActive ? "Active" : "Disabled"}</Row>
          <Row k="Username">{student.admissionNumber}</Row>
          {login.exists && <Row k="Last sign-in">{fmtDate(login.lastLoginAt)}</Row>}
          {password && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 my-2">
              <p>Password: <b className="font-mono">{password}</b></p>
              <p className="text-[11px] text-slate-500 mt-1">Write it down now. It won't be shown again.</p>
            </div>
          )}
          <div className="flex gap-2 py-2">
            <button className={btn} onClick={save} disabled={busy || student.status !== "active"}>
              {login.exists ? "Reset password" : "Create login"}
            </button>
            {login.exists && (
              <button className={btn} onClick={toggle} disabled={busy}>{login.isActive ? "Disable" : "Enable"}</button>
            )}
          </div>
        </>
      )}
    </Section>
  );
}

// one small pop-up used by every action
function ActionModal({ title, fields, onSubmit, onClose }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, f.value || ""])));
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    if (await onSubmit(values)) onClose();
    else setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-xl w-full max-w-sm p-5 space-y-3">
        <h4 className="font-bold text-sm">{title}</h4>
        {fields.map((f) => (
          <label key={f.name} className="block text-[11px] font-bold text-slate-600 uppercase">
            {f.label}
            {f.options ? (
              <select required={f.required} className={`${inp} mt-1`} value={values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}>
                <option value="">Choose…</option>
                {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            ) : (
              <input type={f.type || "text"} required={f.required} className={`${inp} mt-1`} value={values[f.name]} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
            )}
          </label>
        ))}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn} onClick={onClose}>Cancel</button>
          <button className={primary} disabled={busy}>Confirm</button>
        </div>
      </form>
    </div>
  );
}

export default function StudentProfileModal({ studentId, onClose, onEdit, onOpenFees, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("Overview");
  const [action, setAction] = useState(null);
  const [extras, setExtras] = useState(false);
  const [medical, setMedical] = useState(null);
  const base = `/students/${studentId}`;

  const load = useCallback(async () => {
    try {
      const [profile, history, records, foreign, docs] = await Promise.all([
        API.get(`${base}/profile`),
        API.get(`${base}/history`),
        API.get(`${base}/records`),
        API.get(`${base}/foreign`).catch(() => ({ data: {} })),
        API.get(`${base}/documents`).catch(() => ({ data: { documents: [] } })),
      ]);
      setData({
        ...profile.data,
        history: history.data,
        official: records.data.records,
        foreign: foreign.data.foreign,
        documents: docs.data.documents,
      });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load student");
    }
  }, [base]);

  useEffect(() => {
    setData(null);
    setError("");
    setMedical(null);
    setTab("Overview");
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !action && !extras && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, action, extras]);

  const run = async (request, message) => {
    try {
      await request();
      toast.success(message);
      await load();
      onChanged?.();
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong");
      return false;
    }
  };

  const s = data?.student;
  const h = data?.history;
  const today = new Date().toISOString().slice(0, 10);

  const suspend = () => setAction({
    title: "Suspend student",
    fields: [
      { name: "reason", label: "Reason", required: true },
      { name: "startDate", label: "From", type: "date", value: today, required: true },
      { name: "endDate", label: "Last day (blank = until reinstated)", type: "date" },
    ],
    onSubmit: (v) => run(() => API.post(`${base}/suspend`, v), "Student suspended"),
  });

  const transferOut = () => setAction({
    title: "Transfer to another school",
    fields: [
      { name: "school", label: "New school" },
      { name: "reason", label: "Reason", required: true },
      { name: "date", label: "Date", type: "date", value: today, required: true },
      { name: "letterNo", label: "Transfer letter no." },
    ],
    onSubmit: (v) => run(() => API.post(`${base}/transfer-out`, v), "Transfer recorded"),
  });

  const changeStream = () => setAction({
    title: "Move to another stream",
    fields: [{
      name: "stream", label: "New stream", required: true,
      options: s.class.streams.map((x) => x.name || x).filter((x) => x !== s.stream).map((x) => [x, x]),
    }],
    onSubmit: (v) => run(() => API.post(`${base}/class-change`, {
      newClassId: s.class._id,
      newStream: v.stream,
      academicYear: data.fees.academicYear || s.enrolledAcademicYear,
      action: "transferred",
    }), "Stream changed"),
  });

  const changeDorm = async () => {
    try {
      const { dorms } = (await API.get("/dorms")).data;
      const options = dorms
        .filter((d) => d.isActive && d._id !== s.dorm?._id && d.freeBeds !== 0 &&
          (d.genderRestriction === "any" || d.genderRestriction === s.gender) &&
          (!d.classes?.length || d.classes.includes(s.class?._id)))
        .map((d) => [d._id, `${d.name} (${d.freeBeds ?? "∞"} free)`]);
      if (!options.length) return toast.info("No other dorm has a suitable free bed");
      setAction({
        title: s.dorm ? "Move to another dorm" : "Give a bed",
        fields: [{ name: "dormId", label: "Dorm", options, required: true }],
        onSubmit: (v) => run(() => API.post("/dorms/move", { studentIds: [s._id], dormId: v.dormId }), "Dorm updated"),
      });
    } catch {
      toast.error("Failed to load dorms");
    }
  };

  const openDocument = async (id) => {
    const tabRef = window.open("", "_blank"); // opened first so it isn't blocked
    try {
      const { url } = (await API.get(`${base}/documents/${id}`)).data;
      if (tabRef) tabRef.location = url;
      else window.location.assign(url);
    } catch (err) {
      tabRef?.close();
      toast.error(err.response?.data?.message || "Couldn't open the document");
    }
  };

  const loadMedical = () =>
    API.get(`${base}/medical`)
      .then((res) => setMedical(res.data.medical || {}))
      .catch((err) => toast.error(err.response?.data?.message || "Couldn't load medical details"));

  const enrolled = s && ["active", "suspended"].includes(s.status);

  const content = () => {
    const { fees, attendance: att, academics: acad, official, foreign, documents } = data;
    const boarder = s.boardingStatus ? s.boardingStatus === "boarder" : !!s.dorm;
    const suspensions = h.records.filter((r) => r.type === "suspension");

    if (tab === "Overview") return (
      <>
        <Section title="Personal">
          <Row k="Date of birth">{fmtDate(s.dateOfBirth)}</Row>
          <Row k="Age">{ageOf(s.dateOfBirth) ?? "—"}</Row>
          <Row k="Gender"><span className="capitalize">{s.gender || "—"}</span></Row>
          {foreign?.isForeign && <Row k="Nationality">{foreign.nationality}</Row>}
        </Section>
        <Section title="School">
          <Row k="Class">{s.class?.name} {s.stream}</Row>
          <Row k="Class teacher">
            {h.classTeacher ? <>{h.classTeacher.name}<span className="block font-normal text-slate-500">{h.classTeacher.phone}</span></> : "Not assigned"}
          </Row>
          <Row k="Admitted">{fmtDate(s.admissionDate)}</Row>
          <Row k="Academic year">{s.enrolledAcademicYear || "—"}</Row>
          {s.displayRole && <Row k="Role">{s.displayRole}</Row>}
        </Section>
        <Section title="Official records">
          {Object.entries({ ...official.officialIdentifiers }).filter(([k, v]) => v && k !== "verifiedBy").map(([k, v]) => (
            <Row key={k} k={k === "upi" ? "UPI" : human(k)}>{show(v)}</Row>
          ))}
        </Section>
        <Section title="Previous school">
          {Object.entries(official.previousSchool).filter(([, v]) => v).map(([k, v]) => <Row key={k} k={human(k)}>{show(v)}</Row>)}
          {!Object.values(official.previousSchool).some(Boolean) && <Empty>Nothing recorded</Empty>}
        </Section>
        <Section title="Medical">
          {!medical ? (
            <div className="py-2"><button className={btn} onClick={loadMedical}>Show medical details</button></div>
          ) : (
            Object.entries(medical)
              .filter(([k, v]) => v && !["_id", "__v", "student", "updatedBy", "createdAt"].includes(k))
              .map(([k, v]) => <Row key={k} k={human(k)}>{show(v)}</Row>)
          )}
        </Section>
        <PortalLogin key={s._id} student={s} />
      </>
    );

    if (tab === "Guardians") return (
      <>
        {!s.guardians?.length && <p className="text-xs text-red-600 font-semibold mb-3">No guardian on record. Use Edit to add one.</p>}
        {s.guardians?.map((g) => {
          const account = h.guardianLogins.find((x) => x.guardianId === g._id)?.account;
          return (
            <Section key={g._id} title={`${g.relationship || "Guardian"}${g.isPrimaryContact ? " · primary" : ""}`}>
              <Row k="Name">{g.name}</Row>
              <Row k="Phone">{g.phone ? <a className="text-orange-600" href={`tel:${g.phone}`}>{g.phone}</a> : "—"}</Row>
              <Row k="Email">{g.email || "—"}</Row>
              <Row k="Parent login">{account ? `Yes · last sign-in ${fmtDate(account.lastLoginAt)}` : "No"}</Row>
            </Section>
          );
        })}
      </>
    );

    if (tab === "Academics") return (
      <>
        <Section title="Summary">
          <Row k="Average score">{acad.mean === null ? "No approved results" : `${acad.mean}% (${acad.grade})`}</Row>
          <Row k={`Attendance (${att.windowDays} days)`}>{att.pct === null ? "Not recorded" : `${att.pct}% · ${att.present}/${att.days}`}</Row>
        </Section>
        <Section title="Exams and class positions">
          {!acad.exams.length && <Empty>No approved exams yet</Empty>}
          {acad.exams.map((e) => {
            const p = h.exams.find((x) => x.id === e.id);
            return (
              <Row key={e.id} k={`${e.name} · ${e.term || ""} ${e.academicYear || ""}`}>
                {e.mean}% · {e.grade}
                {p && <span className="block font-normal text-slate-500">Position {p.position} of {p.outOf}</span>}
              </Row>
            );
          })}
        </Section>
        <Section title="Class history">
          {[...(s.classHistory || [])].reverse().map((c, i) => (
            <Row key={i} k={`${human(c.action || "enrolled")} · ${c.academicYear || fmtDate(c.date)}`}>{c.class?.name} {c.stream}</Row>
          ))}
        </Section>
      </>
    );

    if (tab === "Fees") return (
      <>
        <Section title={`Balance${fees.academicYear ? ` · ${fees.academicYear}` : ""}`}>
          <Row k="Billed">{kes(fees.billed)}</Row>
          <Row k="Paid">{kes(fees.paid)}</Row>
          <Row k="Balance"><span className={fees.balance > 0 ? "text-red-600" : "text-emerald-600"}>{kes(fees.balance)}</span></Row>
        </Section>
        <Section title="Invoices">
          {!fees.invoices.length && <Empty>No invoices yet</Empty>}
          {fees.invoices.filter((i) => i.status !== "voided").map((i) => (
            <Row key={i._id} k={`${i.academicYear} · ${i.term}`}>
              {kes(i.totalExpected)}<span className="block font-normal text-slate-500">paid {kes(i.totalPaid)}</span>
            </Row>
          ))}
        </Section>
        <Section title="Payments">
          {!h.payments.length && <Empty>No payments yet</Empty>}
          {h.payments.map((p) => (
            <Row key={p._id} k={`${fmtDate(p.paymentDate)} · ${p.receiptNumber} · ${p.method}`}>
              <span className={p.status === "reversed" ? "line-through text-slate-400" : ""}>{kes(p.amount)}</span>
              {p.status === "reversed" && <span className="block font-normal text-red-600">Reversed</span>}
            </Row>
          ))}
        </Section>
        <button className={btn} onClick={onOpenFees}>Open fee ledger</button>
      </>
    );

    if (tab === "Boarding") return (
      <>
        <Section title="Boarding">
          <Row k="Type">{boarder ? "Boarder" : "Day scholar"}</Row>
          {boarder && <Row k="Dorm">{s.dorm?.name || <span className="text-red-600">No bed yet</span>}</Row>}
        </Section>
        {enrolled && boarder && <button className={btn} onClick={changeDorm}>{s.dorm ? "Move dorm" : "Give a bed"}</button>}
      </>
    );

    if (tab === "Library") return (
      <Section title="Borrowed books">
        {!h.books.length && <Empty>No books borrowed</Empty>}
        {h.books.map((b) => (
          <Row key={b._id} k={b.book?.title || "Removed book"}>
            <span className={b.status === "issued" && new Date(b.dueDate) < new Date() ? "text-red-600" : ""}>
              {b.status === "issued" ? `Due ${fmtDate(b.dueDate)}` : `${human(b.status)} ${b.returnedDate ? fmtDate(b.returnedDate) : ""}`}
            </span>
            <span className="block font-normal text-slate-500">
              Issued {fmtDate(b.issuedDate)}{b.fineAmount ? ` · fine ${kes(b.fineAmount)}` : ""}
            </span>
          </Row>
        ))}
      </Section>
    );

    if (tab === "Documents") return (
      <>
        <Section title="Uploaded documents">
          {!documents.length && <Empty>No documents uploaded</Empty>}
          {documents.map((d) => (
            <div key={d._id} className="flex justify-between items-center gap-3 py-2.5">
              <div className="min-w-0">
                <p className="font-semibold truncate">{d.fileName}</p>
                <p className="text-slate-500">{human(d.kind)} · {d.status} · {fmtDate(d.createdAt)}</p>
              </div>
              <button className={btn} onClick={() => openDocument(d._id)}>Download</button>
            </div>
          ))}
        </Section>
        <button className={btn} onClick={() => setExtras(true)}>Upload or review documents</button>
      </>
    );

    return (
      <>
        <Section title="Suspensions">
          {!suspensions.length && <Empty>No suspensions recorded</Empty>}
          {suspensions.map((r) => {
            const end = r.liftedAt || r.endDate;
            const days = Math.max(1, Math.round((new Date(end || today) - new Date(r.startDate)) / 864e5) + (r.liftedAt ? 0 : 1));
            return (
              <div key={r._id} className="py-2.5">
                <p className="font-semibold">{r.reason}</p>
                <p className="text-slate-500">
                  {fmtDate(r.startDate)} to {end ? fmtDate(end) : "now"} · {days} day(s){r.createdBy ? ` · by ${r.createdBy.fullName}` : ""}
                </p>
              </div>
            );
          })}
        </Section>
        <Section title="Transfers out">
          {!h.records.some((r) => r.type === "transfer_out") && <Empty>None</Empty>}
          {h.records.filter((r) => r.type === "transfer_out").map((r) => (
            <div key={r._id} className="py-2.5">
              <p className="font-semibold">{r.destination || "School not given"}</p>
              <p className="text-slate-500">{fmtDate(r.startDate)} · {r.reason}{r.letterNo ? ` · letter ${r.letterNo}` : ""}</p>
            </div>
          ))}
        </Section>
      </>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end" onClick={onClose}>
      <div className="bg-white w-full max-w-2xl h-full flex flex-col shadow-xl" onClick={(e) => e.stopPropagation()}>
        {!data ? (
          <div className="p-6 text-sm text-center">
            <p className={error ? "text-red-600" : "text-slate-400"}>{error || "Loading…"}</p>
            <button className={`${btn} mt-4`} onClick={onClose}>Close</button>
          </div>
        ) : (
          <>
            <header className="px-5 pt-5 border-b border-slate-200">
              <div className="flex items-start gap-3">
                {s.photoUrl ? (
                  <img src={s.photoUrl} alt="" className="w-14 h-14 rounded-lg object-cover" />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-orange-100 text-orange-600 font-bold text-lg flex items-center justify-center">
                    {s.firstName?.[0]}{s.lastName?.[0]}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-lg truncate">{s.firstName} {s.lastName}</h3>
                  <p className="text-xs text-slate-500">
                    <span className="font-mono">{s.admissionNumber}</span> · {s.class?.name} {s.stream} ·{" "}
                    <span className={`capitalize font-semibold ${s.status === "suspended" ? "text-red-600" : ""}`}>{s.status}</span>
                  </p>
                </div>
                <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700">
                  <i className="fa-solid fa-xmark text-xl" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2 mt-3">
                <button className={primary} onClick={() => onEdit(s)}>Edit</button>
                {enrolled && s.class?.streams?.length > 1 && <button className={btn} onClick={changeStream}>Change stream</button>}
                {s.status === "active" && <button className={btn} onClick={suspend}>Suspend</button>}
                {s.status === "suspended" && (
                  <button className={btn} onClick={() => run(() => API.post(`${base}/reinstate`), "Student reinstated")}>Reinstate</button>
                )}
                {enrolled && <button className={btn} onClick={transferOut}>Transfer out</button>}
                {!enrolled && (
                  <button className={btn} onClick={() => window.confirm("Reactivate this student?") && run(() => API.patch(`${base}/archive`, { status: "active" }), "Student reactivated")}>Reactivate</button>
                )}
                {s.status !== "archived" && (
                  <button className={`${btn} text-red-600`} onClick={() => window.confirm("Archive this student?") && run(() => API.patch(`${base}/archive`, { status: "archived" }), "Student archived")}>Archive</button>
                )}
              </div>

              <nav className="flex gap-4 mt-4 overflow-x-auto">
                {TABS.map((t) => (
                  <button key={t} onClick={() => setTab(t)} className={`pb-2 text-xs font-semibold whitespace-nowrap border-b-2 ${tab === t ? "border-orange-500 text-slate-900" : "border-transparent text-slate-500"}`}>
                    {t}
                  </button>
                ))}
              </nav>
            </header>
            <div className="flex-1 overflow-y-auto p-5">{content()}</div>
          </>
        )}
      </div>

      <div onClick={(e) => e.stopPropagation()}>
        {action && <ActionModal {...action} onClose={() => setAction(null)} />}
        {extras && <LearnerExtrasModal student={s} onClose={() => { setExtras(false); load(); }} />}
      </div>
    </div>
  );
}
