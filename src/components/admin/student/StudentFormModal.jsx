// src/components/admin/student/StudentFormModal.jsx
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { useAuth } from "../../../hooks/useAuth";
import Select from "../../ui/Select";
import LearnerRecordFields, { emptyRecords } from "./LearnerRecordFields";
import { ForeignFields, MedicalFields, DocumentPicker, emptyForeign } from "./AdmissionExtraFields";

const emptyGuardian = (primary = false) => ({
  name: "", relationship: "", phone: "", email: "", isPrimaryContact: primary, createLogin: false,
});

const RELATIONS = ["Mother", "Father", "Guardian", "Grandparent", "Aunt", "Uncle", "Sibling", "Other"];
const streamNames = (c) => (c?.streams || []).map((s) => (typeof s === "string" ? s : s.name));
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// usual ages per level — outside these we warn, never block
const AGE_RANGE = { primary: [3, 15], jss: [10, 18], secondary: [13, 22] };

const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500 disabled:bg-slate-100 disabled:text-slate-500";

export default function StudentFormModal({ student, classes, schoolConfig, onClose, onSaved }) {
  const { user } = useAuth();
  const canMedical = user?.role === "admin" || !!user?.medicalAccess;
  const isEdit = !!student;
  const settings = schoolConfig?.admissionSettings || {};
  const genderMode = settings.genderMode || "askEachTime";
  const schoolMode =
    settings.schoolMode || (settings.dormMode && settings.dormMode !== "none" ? "both" : "day");
  const autoDorm = settings.dormAssignment === "auto" || settings.dormMode === "single";
  const academicYears = schoolConfig?.academicYears || [];
  const currentYear = academicYears.find((y) => y.isCurrent)?.year || academicYears[0]?.year || "";

  const yearFor = (date) => {
    const y = date.slice(0, 4);
    return (
      academicYears.find((a) => a.year === y)?.year ||
      academicYears.find((a) => a.year.startsWith(y))?.year ||
      ""
    );
  };

  const originalName = student ? `${student.firstName} ${student.lastName}` : "";
  const originalDate = student?.admissionDate?.slice(0, 10) || "";
  const originalYear = student?.enrolledAcademicYear || "";
  const originalDorm = student?.dorm?._id || student?.dorm || "";
  const originalBoarding = student ? student.boardingStatus || (originalDorm ? "boarder" : "day") : "day";

  const [fullName, setFullName] = useState(originalName);
  const [admissionDate, setAdmissionDate] = useState(originalDate || today());
  const [academicYear, setAcademicYear] = useState(originalYear);
  const [yearTouched, setYearTouched] = useState(!!student?.admissionYearOverridden);
  const [dateOfBirth, setDateOfBirth] = useState(student?.dateOfBirth?.slice(0, 10) || "");
  const [gender, setGender] = useState(student?.gender || "");
  const [classId, setClassId] = useState(student?.class?._id || student?.class || "");
  const [stream, setStream] = useState(student?.stream || "");
  const [boarding, setBoarding] = useState(originalBoarding);
  const [dormId, setDormId] = useState(originalDorm);
  const [displayRole, setDisplayRole] = useState(student?.displayRole || "");
  const [guardians, setGuardians] = useState(
    student?.guardians?.length
      ? student.guardians.map((g) => ({ ...emptyGuardian(), ...g, createLogin: false }))
      : [emptyGuardian(true)]
  );
  // null while an existing record is loading, so it can never be overwritten with blanks
  const [records, setRecords] = useState(isEdit ? null : emptyRecords());
  const [medical, setMedical] = useState({});
  const [files, setFiles] = useState([]);

  const [more, setMore] = useState(false);
  const [manualAdmission, setManualAdmission] = useState(false);
  const [preview, setPreview] = useState(student?.admissionNumber || "");
  const [manualNumber, setManualNumber] = useState("");
  const [dorms, setDorms] = useState([]);
  const [duplicates, setDuplicates] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [draftId, setDraftId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [ccOpen, setCcOpen] = useState(false);
  const [cc, setCc] = useState({ classId: "", stream: "", action: "promoted", year: "" });
  const [ccSaving, setCcSaving] = useState(false);

  const selectedClass = useMemo(() => classes.find((c) => c._id === classId), [classes, classId]);
  const streams = streamNames(selectedClass);
  const ccStreams = streamNames(classes.find((c) => c._id === cc.classId));
  const primaryIndex = Math.max(0, guardians.findIndex((g) => g.isPrimaryContact));
  const effectiveGender = genderMode === "allMale" ? "male" : genderMode === "allFemale" ? "female" : gender;
  const foreign = records?.foreign || emptyForeign();

  const boardingStatus = schoolMode === "boarding" ? "boarder" : schoolMode === "day" ? "day" : boarding;
  const isBoarder = boardingStatus === "boarder";
  const eligibleDorms = dorms.filter(
    (d) =>
      (d.genderRestriction === "any" || d.genderRestriction === effectiveGender) &&
      (!d.classes?.length || d.classes.includes(classId)) &&
      (d.freeBeds !== 0 || d._id === originalDorm)
  );
  // a dorm that no longer suits the class or sex is treated as not chosen
  const chosenDorm = eligibleDorms.some((d) => d._id === dormId) ? dormId : "";
  const canPickDorm = !!classId && !!effectiveGender;
  // new admissions in auto mode are placed by the server
  const pickByHand = isEdit || !autoDorm;

  useEffect(() => {
    if (isEdit) return;
    API.get("/students/drafts").then((res) => setDrafts(res.data.drafts)).catch(() => {});
  }, [isEdit]);

  useEffect(() => {
    if (!isEdit) return;
    API.get(`/students/${student._id}/records`)
      .then((res) => {
        const blank = emptyRecords();
        const { officialIdentifiers, previousSchool } = res.data.records;
        setRecords({
          officialIdentifiers: { ...blank.officialIdentifiers, ...officialIdentifiers },
          previousSchool: {
            ...blank.previousSchool,
            ...previousSchool,
            transferDate: previousSchool.transferDate?.slice(0, 10) || "",
          },
        });
      })
      .catch(() => toast.error("Couldn't load the learner's official details"));
  }, [isEdit, student?._id]);

  // new admissions: the year follows the date until the admin picks one
  useEffect(() => {
    if (!isEdit && !yearTouched) setAcademicYear(yearFor(admissionDate) || currentYear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admissionDate, yearTouched, currentYear]);

  useEffect(() => {
    if (schoolMode === "day") return;
    API.get("/dorms")
      .then((res) => setDorms(res.data.dorms.filter((d) => d.isActive)))
      .catch(() => toast.error("Couldn't load dorms"));
  }, [schoolMode]);

  useEffect(() => {
    if (isEdit || !academicYear) return;
    API.get("/students/next-admission-number", { params: { academicYear } })
      .then((res) => setPreview(res.data.admissionNumber))
      .catch(() => setPreview(""));
  }, [academicYear, isEdit]);

  useEffect(() => setDuplicates([]), [fullName, dateOfBirth]);

  const loadDraft = (id) => {
    setDraftId(id);
    const d = drafts.find((x) => x._id === id)?.data;
    if (!d) return;
    setFullName(d.fullName || "");
    setAdmissionDate(d.admissionDate || today());
    setAcademicYear(d.academicYear || currentYear);
    setYearTouched(!!d.yearTouched);
    setDateOfBirth(d.dateOfBirth || "");
    setGender(d.gender || "");
    setClassId(d.classId || "");
    setStream(d.stream || "");
    setBoarding(d.boarding || (d.dormId ? "boarder" : "day"));
    setDormId(d.dormId || "");
    setDisplayRole(d.displayRole || "");
    setGuardians(d.guardians?.length ? d.guardians : [emptyGuardian(true)]);
    setRecords(d.records || emptyRecords());
    setManualAdmission(!!d.manualAdmission);
    setManualNumber(d.manualNumber || "");
    setMedical({});
    setFiles([]);
  };

  const saveDraft = async () => {
    setSaving(true);
    try {
      const res = await API.post("/students/drafts", {
        draftId: draftId || undefined,
        data: {
          fullName, admissionDate, academicYear, yearTouched, dateOfBirth, gender, classId,
          stream, boarding, dormId, displayRole, guardians, records, manualAdmission, manualNumber,
        },
      });
      const { draft } = res.data;
      setDrafts((prev) => [draft, ...prev.filter((x) => x._id !== draft._id)]);
      setDraftId(draft._id);
      toast.success(files.length || Object.values(medical).some(Boolean)
        ? "Draft saved without medical details and files"
        : "Draft saved");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save draft");
    } finally {
      setSaving(false);
    }
  };

  const changeDate = (value) => {
    setAdmissionDate(value);
    if (isEdit && !yearTouched && value) setAcademicYear(yearFor(value) || academicYear);
  };

  const ageWarning = () => {
    if (!dateOfBirth || !selectedClass || !admissionDate) return "";
    const age = Math.floor((new Date(admissionDate) - new Date(dateOfBirth)) / (365.25 * 864e5));
    const [min, max] = AGE_RANGE[selectedClass.level] || [3, 22];
    return age < min || age > max ? `Age ${age} is unusual for ${selectedClass.name}. Please check the date.` : "";
  };

  const updateGuardian = (index, field, value) =>
    setGuardians((prev) => prev.map((g, i) => (i === index ? { ...g, [field]: value } : g)));
  const setPrimary = (index) =>
    setGuardians((prev) => prev.map((g, i) => ({ ...g, isPrimaryContact: i === index })));
  const removeGuardian = (index) =>
    setGuardians((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.some((g) => g.isPrimaryContact)
        ? next
        : next.map((g, i) => ({ ...g, isPrimaryContact: i === 0 }));
    });

  const fail = (msg) => {
    setError(msg);
    toast.error(msg);
  };

  // runs after admission: a failure here warns but never undoes the admission
  const saveExtras = async (id) => {
    const attempt = async (label, task) => {
      try {
        await task();
      } catch (err) {
        toast.warn(`${label} not saved: ${err.response?.data?.message || "edit the learner to retry"}`);
      }
    };
    await attempt("Official details", () => API.patch(`/students/${id}/records`, { records }));
    if (foreign.isForeign) await attempt("Foreign details", () => API.put(`/students/${id}/foreign`, foreign));
    if (canMedical && Object.values(medical).some(Boolean)) {
      await attempt("Medical details", () => API.put(`/students/${id}/medical`, medical));
    }
    for (const { kind, file } of files) {
      const data = new FormData();
      data.append("kind", kind);
      data.append("file", file);
      await attempt(file.name, () => API.post(`/students/${id}/documents`, data, { timeout: 60000 }));
    }
  };

  // only send a dorm when it really changes
  const dormChange = () => {
    if (schoolMode === "day") return {};
    if (!isBoarder) return originalDorm ? { dormId: null } : {};
    return chosenDorm && chosenDorm !== originalDorm ? { dormId: chosenDorm } : {};
  };

  const submit = async (confirmDuplicate = false) => {
    setError("");
    const name = fullName.trim().replace(/\s+/g, " ");
    const nameChanged = name !== originalName;
    const nowBoarding = isBoarder && (!isEdit || originalBoarding !== "boarder");

    if ((!isEdit || nameChanged) && name.split(" ").length < 2) return fail("Enter at least two names");
    if (!admissionDate) return fail("Admission date is required");
    if (!academicYear && !isEdit) return fail("No academic year is configured. Add one in school settings.");
    if (!isEdit && !dateOfBirth) return fail("Date of birth is required");
    if (genderMode === "askEachTime" && !gender) return fail("Select the learner's sex");
    if (!isEdit && !classId) return fail("Select a class");
    if (!isEdit && streams.length > 0 && !stream) return fail("Select a stream");
    if (nowBoarding && pickByHand && !chosenDorm) return fail("Choose a dorm");
    if (!guardians[primaryIndex]?.phone) return fail("Guardian phone number is required");
    if (!isEdit && manualAdmission && !manualNumber.trim()) return fail("Enter the admission number");
    if (!isEdit && foreign.isForeign &&
      !["countryOfOrigin", "nationality", "documentType", "documentNumber"].every((k) => foreign[k]?.trim())) {
      return fail("Complete the required foreign student fields");
    }

    setSaving(true);
    try {
      let warnings = [];
      let created;
      if (isEdit) {
        if (records) await API.patch(`/students/${student._id}/records`, { records });
        const [firstName, ...rest] = name.split(" ");
        await API.patch(`/students/${student._id}`, {
          ...(nameChanged && { firstName, lastName: rest.join(" ") }),
          dateOfBirth,
          gender: effectiveGender,
          displayRole,
          ...dormChange(),
        });
        if (academicYear && (admissionDate !== originalDate || academicYear !== originalYear)) {
          await API.patch(`/students/${student._id}/admission`, { admissionDate, academicYear });
        }
        const res = await API.patch(`/students/${student._id}/guardians`, { guardians });
        warnings = res.data.warnings || [];
        toast.success("Student updated");
      } else {
        const res = await API.post("/students", {
          fullName: name,
          admissionDate,
          academicYear,
          dateOfBirth,
          gender: effectiveGender,
          classId,
          stream: stream || undefined,
          boardingStatus,
          dormId: isBoarder && !autoDorm ? chosenDorm : undefined,
          displayRole,
          admissionNumber: manualAdmission ? manualNumber.trim() : undefined,
          guardians,
          records,
          confirmDuplicate,
        });
        warnings = res.data.warnings || [];
        created = res.data.student;
        toast.success(`Student admitted: ${created.admissionNumber}`);
        await saveExtras(created._id);
        if (draftId) await API.delete(`/students/drafts/${draftId}`).catch(() => {});
      }
      warnings.forEach((w) => toast.warn(w));
      onSaved(created);
      onClose();
    } catch (err) {
      const found = err.response?.data?.duplicates;
      if (found) setDuplicates(found);
      fail(err.response?.data?.message || "Failed to save student");
    } finally {
      setSaving(false);
    }
  };

  const changeClass = async () => {
    const year = cc.year || currentYear;
    if (!cc.classId) return toast.error("Select a class");
    if (ccStreams.length > 0 && !cc.stream) return toast.error("Select a stream");
    if (!year) return toast.error("Academic year is required");

    setCcSaving(true);
    try {
      await API.post(`/students/${student._id}/class-change`, {
        newClassId: cc.classId,
        newStream: cc.stream || undefined,
        academicYear: year,
        action: cc.action,
      });
      toast.success(`Student ${cc.action}`);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to change class");
    } finally {
      setCcSaving(false);
    }
  };

  const yearOptions = [
    <option key="none" value="">Select year…</option>,
    ...academicYears.map((y) => <option key={y._id} value={y.year}>{y.year}</option>),
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <h3 className="text-lg font-bold">{isEdit ? "Edit student" : "Admit new student"}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-4">
          {!isEdit && drafts.length > 0 && (
            <Select value={draftId} onChange={(e) => loadDraft(e.target.value)} className={inp}>
              <option value="">Resume a saved draft…</option>
              {drafts.map((d) => (
                <option key={d._id} value={d._id}>{d.label} ({new Date(d.updatedAt).toLocaleDateString()})</option>
              ))}
            </Select>
          )}

          <div>
            <label className={lbl}>Admission no.</label>
            <input
              disabled={isEdit || !manualAdmission}
              value={manualAdmission ? manualNumber : preview}
              onChange={(e) => setManualNumber(e.target.value)}
              placeholder="Auto-generated" className={`${inp} font-mono`} />
            {!isEdit && (
              <label className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-1">
                <input type="checkbox" checked={manualAdmission} className="accent-orange-500"
                  onChange={(e) => { setManualAdmission(e.target.checked); if (!manualNumber) setManualNumber(preview); }} />
                Enter manually
              </label>
            )}
          </div>

          <div>
            <label className={lbl}>Learner's full official name</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className={inp} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={lbl}>Admission date</label>
              <input type="date" required max={today()} value={admissionDate} onChange={(e) => changeDate(e.target.value)} className={inp} />
            </div>
            <div>
              <label className={lbl}>Admission year</label>
              <Select value={academicYear} onChange={(e) => { setAcademicYear(e.target.value); setYearTouched(true); }} className={inp}>
                {yearOptions}
              </Select>
              {yearTouched && yearFor(admissionDate) && (
                <button type="button" className="text-[10px] text-orange-600 mt-1"
                  onClick={() => { setYearTouched(false); setAcademicYear(yearFor(admissionDate)); }}>
                  Match the admission date
                </button>
              )}
            </div>
            <div>
              <label className={lbl}>Date of birth</label>
              <input type="date" max={today()} value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className={inp} />
            </div>
            <div>
              <label className={lbl}>Sex</label>
              {genderMode === "askEachTime" ? (
                <Select value={gender} onChange={(e) => setGender(e.target.value)} className={inp}>
                  <option value="">Select…</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </Select>
              ) : (
                <input disabled value={effectiveGender} className={`${inp} capitalize`} />
              )}
            </div>
          </div>
          {ageWarning() && <p className="text-[11px] text-amber-700">{ageWarning()}</p>}

          {!isEdit ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={lbl}>Class</label>
                <Select value={classId} onChange={(e) => { setClassId(e.target.value); setStream(""); }} className={inp}>
                  <option value="">Select class…</option>
                  {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </Select>
              </div>
              {streams.length > 0 && (
                <div>
                  <label className={lbl}>Stream</label>
                  <Select value={stream} onChange={(e) => setStream(e.target.value)} className={inp}>
                    <option value="">Select stream…</option>
                    {streams.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
              <div className="flex justify-between text-[11px]">
                <span>Class: <b>{student.class?.name} {student.stream}</b></span>
                <button type="button" onClick={() => setCcOpen(!ccOpen)} className="font-semibold text-orange-600">
                  {ccOpen ? "Cancel" : "Promote / transfer"}
                </button>
              </div>
              {ccOpen && (
                <div className="grid grid-cols-2 gap-2">
                  <Select value={cc.classId} onChange={(e) => setCc({ ...cc, classId: e.target.value, stream: "" })} className={inp}>
                    <option value="">New class…</option>
                    {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </Select>
                  {ccStreams.length > 0 && (
                    <Select value={cc.stream} onChange={(e) => setCc({ ...cc, stream: e.target.value })} className={inp}>
                      <option value="">New stream…</option>
                      {ccStreams.map((s) => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  )}
                  <Select value={cc.action} onChange={(e) => setCc({ ...cc, action: e.target.value })} className={inp}>
                    <option value="promoted">Promoted</option>
                    <option value="repeated">Repeated</option>
                    <option value="transferred">Transferred</option>
                  </Select>
                  <Select value={cc.year || currentYear} onChange={(e) => setCc({ ...cc, year: e.target.value })} className={inp}>
                    {yearOptions}
                  </Select>
                  <button type="button" onClick={changeClass} disabled={ccSaving}
                    className="col-span-2 bg-slate-800 text-white text-xs font-bold py-2 rounded-lg disabled:opacity-60">
                    {ccSaving ? "Saving…" : "Confirm class change"}
                  </button>
                </div>
              )}
            </div>
          )}

          {schoolMode !== "day" && (
            <div className="space-y-2">
              {schoolMode === "both" && (
                <div>
                  <span className={lbl}>Boarding</span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    {[["day", "Day scholar"], ["boarder", "Boarder"]].map(([value, label]) => (
                      <button type="button" key={value} onClick={() => setBoarding(value)}
                        className={`py-1.5 rounded-md text-xs font-semibold ${boarding === value ? "bg-white shadow text-orange-600" : "text-slate-500"}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {isBoarder && (pickByHand ? (
                <div>
                  <label className={lbl}>Dorm</label>
                  <Select value={chosenDorm} disabled={!canPickDorm} onChange={(e) => setDormId(e.target.value)} className={inp}>
                    <option value="">{canPickDorm ? "Choose a dorm…" : "Select sex and class first"}</option>
                    {eligibleDorms.map((d) => (
                      <option key={d._id} value={d._id}>{d.name} ({d.freeBeds ?? "∞"} free)</option>
                    ))}
                  </Select>
                  {canPickDorm && !eligibleDorms.length && (
                    <p className="text-[11px] text-red-600 mt-1">No suitable dorm has a free bed. Add beds under Dorms.</p>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  <i className="fa-solid fa-bed text-orange-500 mr-1" />
                  A bed in the least-filled suitable dorm is assigned when you admit.
                </p>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <label className={lbl}>Parents / guardians</label>
            {guardians.map((g, i) => (
              <div key={i} className="bg-slate-50 border border-slate-200 rounded-lg p-3 grid grid-cols-2 gap-2">
                <input placeholder="Full name" value={g.name} onChange={(e) => updateGuardian(i, "name", e.target.value)} className={inp} />
                <select value={g.relationship || ""} onChange={(e) => updateGuardian(i, "relationship", e.target.value)} className={inp}>
                  <option value="">Relationship…</option>
                  {g.relationship && !RELATIONS.includes(g.relationship) && <option value={g.relationship}>{g.relationship}</option>}
                  {RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <input type="tel" required={i === primaryIndex} placeholder="0712345678, or + country code" value={g.phone || ""}
                  onChange={(e) => updateGuardian(i, "phone", e.target.value)} className={`${inp} col-span-2 sm:col-span-1`} />
                <input type="email" placeholder="Email (optional)" value={g.email || ""}
                  onChange={(e) => updateGuardian(i, "email", e.target.value)} className={`${inp} col-span-2 sm:col-span-1`} />
                <label className="flex items-center gap-1.5 text-[10px]">
                  <input type="radio" name="primary" checked={i === primaryIndex} onChange={() => setPrimary(i)} />
                  Primary contact
                </label>
                <label className="flex items-center gap-1.5 text-[10px]">
                  <input type="checkbox" checked={!!g.createLogin} onChange={(e) => updateGuardian(i, "createLogin", e.target.checked)} />
                  Create parent login
                </label>
                {guardians.length > 1 && (
                  <button type="button" onClick={() => removeGuardian(i)} className="col-span-2 text-[10px] text-red-600 text-right">
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button type="button" onClick={() => setGuardians([...guardians, emptyGuardian()])} className="text-[11px] font-semibold text-orange-600">
              + Add guardian
            </button>
          </div>

          {!isEdit && (
            <ForeignFields value={foreign} onChange={(next) => setRecords({ ...records, foreign: next })} />
          )}

          <button type="button" onClick={() => setMore(!more)} className="text-xs font-semibold text-orange-600">
            {more ? "− Fewer details" : "+ More details"}
          </button>

          {more && (
            <div className="space-y-4 border-t border-slate-200 pt-3">
              <div>
                <label className={lbl}>Display role (optional)</label>
                <input value={displayRole} onChange={(e) => setDisplayRole(e.target.value)} placeholder="e.g. Class President" className={inp} />
              </div>

              {records ? (
                <LearnerRecordFields value={records} onChange={setRecords} />
              ) : (
                <p className="text-xs text-slate-500">Official details not loaded.</p>
              )}

              {!isEdit && canMedical && <MedicalFields value={medical} onChange={setMedical} />}
              {!isEdit && <DocumentPicker files={files} onChange={setFiles} />}
            </div>
          )}

          {duplicates.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs space-y-1">
              <p className="font-bold">Possible existing learner. Check before continuing:</p>
              {duplicates.map((d) => (
                <p key={d.id}>
                  {d.admissionNumber} · {d.name} · {d.dateOfBirth || "no DOB"} · {d.className} · {d.status}
                </p>
              ))}
              <button type="button" disabled={saving} onClick={() => submit(true)} className="font-bold text-amber-800 underline">
                This is a different learner — admit anyway
              </button>
            </div>
          )}

          {error && <p className="text-xs text-red-700">{error}</p>}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg">
              Cancel
            </button>
            {!isEdit && (
              <button type="button" onClick={saveDraft} disabled={saving} className="px-4 py-2 text-xs font-semibold border border-orange-300 text-orange-700 rounded-lg disabled:opacity-60">
                Save draft
              </button>
            )}
            <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-bold bg-orange-500 text-white rounded-lg disabled:opacity-60">
              {saving ? "Saving…" : isEdit ? "Save changes" : "Admit student"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
