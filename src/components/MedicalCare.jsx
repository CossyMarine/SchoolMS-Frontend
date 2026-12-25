// Medical records for chosen staff; admins also choose who has access
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../api/axios";
import { useAuth } from "../hooks/useAuth";
import { MedicalFields } from "./admin/student/AdmissionExtraFields";

const inp = "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white";
const oops = (err) => toast.error(err.response?.data?.message || "Something went wrong");

export default function MedicalCare() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("learners");
  const [q, setQ] = useState("");
  const [students, setStudents] = useState([]);
  const [picked, setPicked] = useState(null);
  const [medical, setMedical] = useState(null); // null = not loaded, so blanks never overwrite
  const [staff, setStaff] = useState([]);
  const [busy, setBusy] = useState(false);

  const isAdmin = user?.role === "admin";
  const allowed = isAdmin || (["teacher", "moderator", "librarian"].includes(user?.role) && user?.medicalAccess);

  useEffect(() => {
    if (!open || q.trim().length < 2) return setStudents([]);
    let alive = true;
    const timer = setTimeout(() => {
      API.get("/students/medical/search", { params: { q } })
        .then((r) => alive && setStudents(r.data.students))
        .catch(oops);
    }, 300);
    return () => { alive = false; clearTimeout(timer); };
  }, [q, open]);

  useEffect(() => {
    setMedical(null);
    if (!picked) return;
    let alive = true;
    API.get(`/students/${picked._id}/medical`)
      .then((r) => alive && setMedical(r.data.medical))
      .catch(oops);
    return () => { alive = false; };
  }, [picked]);

  useEffect(() => {
    if (open && tab === "access") {
      API.get("/students/medical/staff").then((r) => setStaff(r.data.staff)).catch(oops);
    }
  }, [open, tab]);

  if (!allowed) return null;

  const close = () => {
    setOpen(false);
    setPicked(null);
    setQ("");
    setTab("learners");
  };

  const save = async () => {
    setBusy(true);
    try {
      await API.put(`/students/${picked._id}/medical`, medical);
      toast.success("Medical details saved");
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (person) => {
    const next = !person.medicalAccess;
    try {
      await API.put(`/students/medical/staff/${person._id}`, { allowed: next });
      setStaff((list) => list.map((s) => (s._id === person._id ? { ...s, medicalAccess: next } : s)));
    } catch (err) {
      oops(err);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="fixed bottom-20 md:bottom-4 right-4 z-40 px-4 py-3 text-xs font-bold bg-slate-800 text-white rounded-full shadow-lg print:hidden">
        <i className="fa-solid fa-heart-pulse mr-2" />Medical
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl w-full max-w-lg p-5 max-h-[88vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold">Medical and emergency care</h3>
              <button type="button" onClick={close} className="text-xs font-semibold">Close</button>
            </div>

            {isAdmin && (
              <div className="flex bg-slate-100 rounded-lg p-1 text-xs font-semibold">
                {[["learners", "Learners"], ["access", "Who has access"]].map(([key, label]) => (
                  <button key={key} type="button" onClick={() => setTab(key)}
                    className={`flex-1 py-1.5 rounded-md ${tab === key ? "bg-white text-orange-600 shadow-sm" : "text-slate-500"}`}>
                    {label}
                  </button>
                ))}
              </div>
            )}

            {tab === "access" ? (
              <div className="space-y-2">
                {staff.map((s) => (
                  <button key={s._id} type="button" role="switch" aria-checked={!!s.medicalAccess} onClick={() => toggle(s)}
                    className="w-full flex justify-between items-center border border-slate-200 rounded-lg p-3 text-left text-xs">
                    <span>
                      <b className="block">{s.fullName}</b>
                      <span className="text-slate-500 capitalize">{s.moderatorTitle || s.role}</span>
                    </span>
                    <span className={`font-bold ${s.medicalAccess ? "text-green-700" : "text-slate-400"}`}>
                      {s.medicalAccess ? "Allowed" : "No access"}
                    </span>
                  </button>
                ))}
              </div>
            ) : picked ? (
              <div className="space-y-3">
                <button type="button" onClick={() => setPicked(null)} className="text-xs text-orange-600 font-semibold">← Back to search</button>
                <p className="text-sm font-bold">{picked.firstName} {picked.lastName} · {picked.admissionNumber}</p>
                {medical ? (
                  <>
                    <MedicalFields value={medical} onChange={setMedical} />
                    <button type="button" onClick={save} disabled={busy}
                      className="px-4 py-2 text-xs font-bold bg-orange-500 text-white rounded-lg disabled:opacity-60">
                      {busy ? "Saving…" : "Save"}
                    </button>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">Loading…</p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or admission no." className={inp} />
                {students.map((s) => (
                  <button key={s._id} type="button" onClick={() => setPicked(s)}
                    className="w-full text-left border border-slate-200 rounded-lg p-3 text-xs hover:bg-slate-50">
                    <b>{s.firstName} {s.lastName}</b> · {s.admissionNumber} · {s.class?.name} {s.stream}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
