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
  if (v && typeof v === "object")
    return Object.entries(v).filter(([k, x]) => k !== "_id" && x).map(([k, x]) => `${human(k)}: ${show(x)}`).join("; ");
  if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDate(v);
  return v || "—";
};

const TABS = ["Summary", "Records", "Timeline"];
const btn = "min-h-[44px] px-4 rounded-xl text-sm font-semibold border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50";
const primary = "min-h-[44px] px-4 rounded-xl text-sm font-semibold bg-orange-600 hover:bg-orange-700 text-white disabled:opacity-50";
const inp = "w-full px-3 py-2.5 border border-slate-300 rounded-lg text-base focus:outline-none focus:border-orange-500";

function Section({ id, title, icon, children }) {
  return (
    <section id={id} className="scroll-mt-16 rounded-2xl border border-slate-200 bg-white p-4">
      <h4 className="flex items-center gap-2 text-base font-bold text-slate-900 mb-1">
        <i className={`fa-solid ${icon} text-orange-600 w-5 text-center`} />
        {title}
      </h4>
      <div className="divide-y divide-slate-100 text-sm">{children}</div>
    </section>
  );
}

function Row({ k, children }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <span className="text-slate-600">{k}</span>
      <span className="font-semibold text-slate-900 text-right break-words min-w-0">{children}</span>
    </div>
  );
}

const Empty = ({ children }) => <p className="py-3 text-slate-500">{children}</p>;
const Sub = ({ children }) => <span className="block font-normal text-slate-500">{children}</span>;

function Stat({ label, value, note, alert, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={`rounded-2xl p-3 text-left ${alert ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-900"}`}>
      <span className="block text-sm">{label}</span>
      <span className="block text-xl font-bold leading-tight">{value}</span>
      {note && <span className="block text-xs mt-0.5">{note}</span>}
    </Tag>
  );
}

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
    <Section title="Student portal login" icon="fa-key">
      {error && <p className="py-2 text-red-600">{error}</p>}
      {login && (
        <>
          <Row k="Status">{!login.exists ? "No login yet" : login.isActive ? "Active" : "Disabled"}</Row>
          <Row k="Username">{student.admissionNumber}</Row>
          {login.exists && <Row k="Last sign-in">{fmtDate(login.lastLoginAt)}</Row>}
          {password && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 my-2">
              <p>Password: <b className="font-mono text-base">{password}</b></p>
              <p className="text-xs text-slate-600 mt-1">Write it down now. It won't be shown again.</p>
            </div>
          )}
          <div className="flex gap-2 pt-3">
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
      <form onSubmit={submit} className="bg-white rounded-2xl w-full max-w-sm p-5 space-y-3">
        <h4 className="font-bold text-lg">{title}</h4>
        {fields.map((f) => {
          const props = {
            required: f.required,
            className: `${inp} mt-1`,
            value: values[f.name],
            onChange: (e) => setValues({ ...values, [f.name]: e.target.value }),
          };
          return (
            <label key={f.name} className="block text-sm font-semibold text-slate-700">
              {f.label}
              {f.options ? (
                <select {...props}>
                  <option value="">Choose…</option>
                  {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              ) : (
                <input type={f.type || "text"} {...props} />
              )}
            </label>
          );
        })}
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
  const [tab, setTab] = useState("Summary");
  const [focus, setFocus] = useState("");
  const [sheet, setSheet] = useState(false);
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
    setSheet(false);
    setFocus("");
    setTab("Summary");
    load();
  }, [load]);

  useEffect(() => {
    if (focus) document.getElementById(focus)?.scrollIntoView({ behavior: "smooth" });
  }, [focus, tab]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || action || extras) return;
      if (sheet) setSheet(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, action, extras, sheet]);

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
  const enrolled = s && ["active", "suspended"].includes(s.status);
  const boarder = s && (s.boardingStatus ? s.boardingStatus === "boarder" : !!s.dorm);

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

  const jump = (id) => {
    setTab("Timeline");
    setFocus(id);
  };

  const actions = () => [
    ["Edit details", "fa-pen", () => onEdit(s)],
    enrolled && s.class?.streams?.length > 1 && ["Change stream", "fa-shuffle", changeStream],
    enrolled && boarder && [s.dorm ? "Move dorm" : "Give a bed", "fa-bed", changeDorm],
    s.status === "active" && ["Suspend", "fa-ban", suspend],
    s.status === "suspended" && ["Reinstate", "fa-rotate-left", () => run(() => API.post(`${base}/reinstate`), "Student reinstated")],
    enrolled && ["Transfer out", "fa-right-from-bracket", transferOut],
    !enrolled && ["Reactivate", "fa-rotate-left", () =>
      window.confirm("Reactivate this student?") && run(() => API.patch(`${base}/archive`, { status: "active" }), "Student reactivated")],
    s.status !== "archived" && ["Archive", "fa-box-archive", () =>
      window.confirm("Archive this student?") && run(() => API.patch(`${base}/archive`, { status: "archived" }), "Student archived"), true],
  ].filter(Boolean);

  const body = () => {
    const { fees, attendance: att, academics: acad, official, foreign, documents } = data;
    const due = fees.totalDue ?? fees.balance;
    const latest = acad.exams[0];
    const position = latest && h.exams.find((x) => x.id === latest.id);
    const lastPayment = h.payments.find((p) => p.status !== "reversed");
    const overdue = h.books.filter((b) => b.status === "issued" && new Date(b.dueDate) < new Date()).length;
    const suspensions = h.records.filter((r) => r.type === "suspension");
    const transfers = h.records.filter((r) => r.type === "transfer_out");
    const alerts = [
      s.status === "suspended" && "Currently suspended",
      !s.guardians?.length && "No guardian on record",
      enrolled && boarder && !s.dorm && "Boarder with no bed",
      overdue && `${overdue} library book(s) overdue`,
    ].filter(Boolean);
    const ids = Object.entries({ ...official.officialIdentifiers }).filter(([k, v]) => v && k !== "verifiedBy");
    const previous = Object.entries({ ...official.previousSchool }).filter(([, v]) => v);

    return (
      <>
        <div className="bg-orange-900 text-white px-4 pb-5 flex items-center gap-4">
          {s.photoUrl ? (
            <img src={s.photoUrl} alt="" className="w-24 h-28 rounded-xl object-cover border-2 border-orange-100" />
          ) : (
            <div className="w-24 h-28 shrink-0 rounded-xl bg-orange-100 text-orange-900 text-3xl font-bold flex items-center justify-center">
              {s.firstName?.[0]}{s.lastName?.[0]}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-2xl font-bold leading-tight break-words">{s.firstName} {s.lastName}</h3>
            <p className="text-base mt-1">{s.class?.name} {s.stream}, {boarder ? "boarder" : "day scholar"}</p>
            <p className="font-mono text-base">{s.admissionNumber}</p>
            <span className={`inline-block mt-1 px-3 py-0.5 rounded-full text-sm font-semibold capitalize ${s.status === "active" ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-800"}`}>
              {s.status}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 p-4">
          <Stat
            label={due > 0 ? "Fees owing" : fees.invoices.length ? "Fees cleared" : "Not billed"}
            value={kes(due)}
            note={fees.arrears > 0 && `Arrears ${kes(fees.arrears)}`}
            alert={due > 0}
            onClick={() => jump("fees")}
          />
          <Stat label="Attendance" value={att.pct === null ? "—" : `${att.pct}%`} note={`Last ${att.windowDays} days`} />
          <Stat label="Mean score" value={acad.mean === null ? "—" : `${acad.mean}% ${acad.grade || ""}`} onClick={() => jump("exams")} />
          <Stat label="Class position" value={position ? `${position.position} of ${position.outOf}` : "—"} note={latest?.name} onClick={() => jump("exams")} />
        </div>

        {alerts.length > 0 && (
          <ul className="mx-4 mb-4 rounded-2xl bg-amber-50 text-amber-900 p-3 text-sm font-semibold space-y-1">
            {alerts.map((a) => <li key={a}><i className="fa-solid fa-triangle-exclamation mr-2" />{a}</li>)}
          </ul>
        )}

        <nav className="sticky top-0 z-10 flex bg-white border-y border-slate-200">
          {TABS.map((t) => (
            <button key={t} onClick={() => { setTab(t); setFocus(""); }} className={`flex-1 py-3 text-sm font-bold border-b-4 ${tab === t ? "border-orange-600 text-slate-900" : "border-transparent text-slate-500"}`}>
              {t}
            </button>
          ))}
        </nav>

        <div className="p-4 space-y-3 bg-slate-50">
          {tab === "Summary" && (
            <>
              {s.guardians?.map((g) => (
                <div key={g._id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="min-w-0">
                    <p className="text-base font-bold truncate">{g.name}</p>
                    <p className="text-sm text-slate-600">{g.relationship || "Guardian"}{g.isPrimaryContact ? ", primary contact" : ""}</p>
                  </div>
                  {g.phone && (
                    <a href={`tel:${g.phone}`} aria-label={`Call ${g.name}`} className="w-12 h-12 shrink-0 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                      <i className="fa-solid fa-phone" />
                    </a>
                  )}
                </div>
              ))}
              <Section title="At a glance" icon="fa-school">
                <Row k="Class teacher">
                  {h.classTeacher ? <>{h.classTeacher.name}<Sub>{h.classTeacher.phone}</Sub></> : "Not assigned"}
                </Row>
                <Row k="Age">{ageOf(s.dateOfBirth) ?? "—"}</Row>
                <Row k="Gender"><span className="capitalize">{s.gender || "—"}</span></Row>
                {boarder && <Row k="Dorm">{s.dorm?.name || "No bed yet"}</Row>}
                {s.displayRole && <Row k="Role">{s.displayRole}</Row>}
                <Row k="Last payment">{lastPayment ? <>{kes(lastPayment.amount)}<Sub>{fmtDate(lastPayment.paymentDate)}</Sub></> : "None"}</Row>
              </Section>
            </>
          )}

          {tab === "Records" && (
            <>
              <Section title="Personal" icon="fa-id-card">
                <Row k="Date of birth">{fmtDate(s.dateOfBirth)}</Row>
                {foreign?.isForeign && <Row k="Nationality">{foreign.nationality}</Row>}
                <Row k="Admitted">{fmtDate(s.admissionDate)}</Row>
                <Row k="Academic year">{s.enrolledAcademicYear || "—"}</Row>
              </Section>
              <Section title="Guardians" icon="fa-users">
                {!s.guardians?.length && <Empty>None. Use Actions, then Edit details, to add one.</Empty>}
                {s.guardians?.map((g) => {
                  const account = h.guardianLogins.find((x) => x.guardianId === g._id)?.account;
                  return (
                    <Row key={g._id} k={g.name}>
                      {g.phone || "No phone"}<Sub>{g.email || "No email"}</Sub>
                      <Sub>{account ? `Parent login, last sign-in ${fmtDate(account.lastLoginAt)}` : "No parent login"}</Sub>
                    </Row>
                  );
                })}
              </Section>
              <Section title="Official records" icon="fa-stamp">
                {!ids.length && <Empty>Nothing recorded</Empty>}
                {ids.map(([k, v]) => <Row key={k} k={k === "upi" ? "UPI" : human(k)}>{show(v)}</Row>)}
              </Section>
              <Section title="Previous school" icon="fa-building-columns">
                {!previous.length && <Empty>Nothing recorded</Empty>}
                {previous.map(([k, v]) => <Row key={k} k={human(k)}>{show(v)}</Row>)}
              </Section>
              <Section title="Medical" icon="fa-heart-pulse">
                {!medical ? (
                  <div className="pt-3"><button className={btn} onClick={loadMedical}>Show medical details</button></div>
                ) : (
                  Object.entries(medical)
                    .filter(([k, v]) => v && !["_id", "__v", "student", "updatedBy", "createdAt"].includes(k))
                    .map(([k, v]) => <Row key={k} k={human(k)}>{show(v)}</Row>)
                )}
              </Section>
              <Section title="Documents" icon="fa-folder-open">
                {!documents.length && <Empty>No documents uploaded</Empty>}
                {documents.map((d) => (
                  <div key={d._id} className="flex justify-between items-center gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{d.fileName}</p>
                      <p className="text-slate-500">{human(d.kind)}, {d.status}, {fmtDate(d.createdAt)}</p>
                    </div>
                    <button className={btn} onClick={() => openDocument(d._id)}>Download</button>
                  </div>
                ))}
                <div className="pt-3"><button className={btn} onClick={() => setExtras(true)}>Upload or review</button></div>
              </Section>
              <PortalLogin key={s._id} student={s} />
            </>
          )}

          {tab === "Timeline" && (
            <>
              <Section id="fees" title="Fees" icon="fa-money-bill-wave">
                <Row k="Billed this year">{kes(fees.billed)}</Row>
                <Row k="Paid this year">{kes(fees.paid)}</Row>
                {fees.arrears > 0 && <Row k="Arrears from earlier years">{kes(fees.arrears)}</Row>}
                <Row k="Total owing">{kes(due)}</Row>
                {fees.invoices.map((i) => (
                  <Row key={i._id} k={`${i.academicYear}, ${i.term}`}>{kes(i.totalExpected)}<Sub>paid {kes(i.totalPaid)}</Sub></Row>
                ))}
              </Section>
              <Section title="Payments" icon="fa-receipt">
                {!h.payments.length && <Empty>No payments yet</Empty>}
                {h.payments.map((p) => (
                  <Row key={p._id} k={`${fmtDate(p.paymentDate)}, ${p.receiptNumber}, ${p.method}`}>
                    <span className={p.status === "reversed" ? "line-through text-slate-400" : ""}>{kes(p.amount)}</span>
                    {p.status === "reversed" && <Sub>Reversed</Sub>}
                  </Row>
                ))}
              </Section>
              <Section id="exams" title="Exams" icon="fa-chart-line">
                {!acad.exams.length && <Empty>No approved exams yet</Empty>}
                {acad.exams.map((e) => {
                  const p = h.exams.find((x) => x.id === e.id);
                  return (
                    <div key={e.id} className="py-3">
                      <div className="flex justify-between gap-3">
                        <span>{e.name} {e.term} {e.academicYear}</span>
                        <b>{e.mean}% {e.grade}</b>
                      </div>
                      <div className="h-2 mt-2 rounded-full bg-slate-100">
                        <div className="h-2 rounded-full bg-orange-600" style={{ width: `${Math.min(100, e.mean)}%` }} />
                      </div>
                      {p && <p className="text-slate-500 mt-1">Position {p.position} of {p.outOf}</p>}
                    </div>
                  );
                })}
              </Section>
              <Section title="Class history" icon="fa-route">
                {[...(s.classHistory || [])].reverse().map((c, i) => (
                  <Row key={i} k={`${human(c.action || "enrolled")}, ${c.academicYear || fmtDate(c.date)}`}>{c.class?.name} {c.stream}</Row>
                ))}
              </Section>
              <Section title="Library" icon="fa-book">
                {!h.books.length && <Empty>No books borrowed</Empty>}
                {h.books.map((b) => (
                  <Row key={b._id} k={b.book?.title || "Removed book"}>
                    <span className={b.status === "issued" && new Date(b.dueDate) < new Date() ? "text-red-600" : ""}>
                      {b.status === "issued" ? `Due ${fmtDate(b.dueDate)}` : `${human(b.status)} ${b.returnedDate ? fmtDate(b.returnedDate) : ""}`}
                    </span>
                    <Sub>Issued {fmtDate(b.issuedDate)}{b.fineAmount ? `, fine ${kes(b.fineAmount)}` : ""}</Sub>
                  </Row>
                ))}
              </Section>
              <Section title="Suspensions and transfers" icon="fa-clock-rotate-left">
                {!suspensions.length && !transfers.length && <Empty>None recorded</Empty>}
                {suspensions.map((r) => {
                  const end = r.liftedAt || r.endDate;
                  const days = Math.max(1, Math.round((new Date(end || today) - new Date(r.startDate)) / 864e5) + (r.liftedAt ? 0 : 1));
                  return (
                    <div key={r._id} className="py-3">
                      <p className="font-semibold">Suspended: {r.reason}</p>
                      <p className="text-slate-500">
                        {fmtDate(r.startDate)} to {end ? fmtDate(end) : "now"}, {days} day(s){r.createdBy ? `, by ${r.createdBy.fullName}` : ""}
                      </p>
                    </div>
                  );
                })}
                {transfers.map((r) => (
                  <div key={r._id} className="py-3">
                    <p className="font-semibold">Transferred to {r.destination || "school not given"}</p>
                    <p className="text-slate-500">{fmtDate(r.startDate)}, {r.reason}{r.letterNo ? `, letter ${r.letterNo}` : ""}</p>
                  </div>
                ))}
              </Section>
            </>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex justify-end" onClick={onClose}>
      <div className="relative bg-white w-full max-w-xl h-full flex flex-col shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="bg-orange-900 text-white flex justify-between items-center px-4 py-2">
          <span className="text-sm font-semibold">Student profile</span>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        {!data ? (
          <p className={`p-6 text-center ${error ? "text-red-600" : "text-slate-500"}`}>{error || "Loading…"}</p>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto">{body()}</div>
            <footer className="grid grid-cols-2 gap-2 p-3 border-t border-slate-200">
              <button className={btn} onClick={onOpenFees}><i className="fa-solid fa-wallet mr-2" />Fee ledger</button>
              <button className={primary} onClick={() => setSheet(true)}><i className="fa-solid fa-ellipsis mr-2" />Actions</button>
            </footer>
          </>
        )}

        {sheet && data && (
          <div className="absolute inset-0 z-20 bg-black/40 flex items-end" onClick={() => setSheet(false)}>
            <div className="w-full bg-white rounded-t-3xl p-3" onClick={(e) => e.stopPropagation()}>
              {actions().map(([label, icon, onClick, danger]) => (
                <button key={label} onClick={() => { setSheet(false); onClick(); }} className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-xl text-base font-semibold text-left hover:bg-slate-50 ${danger ? "text-red-600" : ""}`}>
                  <i className={`fa-solid ${icon} w-5 text-center`} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div onClick={(e) => e.stopPropagation()}>
        {action && <ActionModal {...action} onClose={() => setAction(null)} />}
        {extras && <LearnerExtrasModal student={s} onClose={() => { setExtras(false); load(); }} />}
      </div>
    </div>
  );
}
