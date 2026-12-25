// src/components/admin/student/StudentFormModal.jsx
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import LearnerRecordFields, { emptyRecords } from "./LearnerRecordFields";

const emptyGuardian = (primary = false) => ({
  name: "", relationship: "", phone: "", email: "", isPrimaryContact: primary, createLogin: false,
});

const streamNames = (c) => (c?.streams || []).map((s) => (typeof s === "string" ? s : s.name));
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// usual ages per level — outside these we warn, never block
const AGE_RANGE = { primary: [3, 15], jss: [10, 18], secondary: [13, 22] };

const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500 disabled:bg-slate-100 disabled:text-slate-500";

export default function StudentFormModal({ student, classes, schoolConfig, onClose, onSaved }) {
  const isEdit = !!student;
  const settings = schoolConfig?.admissionSettings || {};
  const genderMode = settings.genderMode || "askEachTime";
  const dormMode = settings.dormMode || "none";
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

  const [fullName, setFullName] = useState(originalName);
  const [admissionDate, setAdmissionDate] = useState(originalDate || today());
  const [academicYear, setAcademicYear] = useState(originalYear);
  const [yearTouched, setYearTouched] = useState(!!student?.admissionYearOverridden);
  const [dateOfBirth, setDateOfBirth] = useState(student?.dateOfBirth?.slice(0, 10) || "");
  const [gender, setGender] = useState(student?.gender || "");
  const [classId, setClassId] = useState(student?.class?._id || student?.class || "");
  const [stream, setStream] = useState(student?.stream || "");
  const [dormId, setDormId] = useState(student?.dorm?._id || student?.dorm || "");
  const [displayRole, setDisplayRole] = useState(student?.displayRole || "");
  const [guardians, setGuardians] = useState(
    student?.guardians?.length
      ? student.guardians.map((g) => ({ ...emptyGuardian(), ...g, createLogin: false }))
      : [emptyGuardian(true)]
  );
  // null while an existing record is loading, so it can never be overwritten with blanks
  const [records, setRecords] = useState(isEdit ? null : emptyRecords());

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
    if (dormMode === "none") return;
    API.get("/dorms")
      .then((res) => setDorms(res.data.dorms.filter((d) => d.isActive)))
      .catch(() => {});
  }, [dormMode]);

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
    setDormId(d.dormId || "");
    setDisplayRole(d.displayRole || "");
    setGuardians(d.guardians?.length ? d.guardians : [emptyGuardian(true)]);
    setRecords(d.records || emptyRecords());
    setManualAdmission(!!d.manualAdmission);
    setManualNumber(d.manualNumber || "");
  };

  const saveDraft = async () => {
    setSaving(true);
    try {
      const res = await API.post("/students/drafts", {
        draftId: draftId || undefined,
        data: {
          fullName, admissionDate, academicYear, yearTouched, dateOfBirth, gender, classId,
          stream, dormId, displayRole, guardians, records, manualAdmission, manualNumber,
        },
      });
      const { draft } = res.data;
      setDrafts((prev) => [draft, ...prev.filter((x) => x._id !== draft._id)]);
      setDraftId(draft._id);
      toast.success("Draft saved");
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

  const submit = async (confirmDuplicate = false) => {
    setError("");
    const name = fullName.trim().replace(/\s+/g, " ");
    const nameChanged = name !== originalName;

    if ((!isEdit || nameChanged) && name.split(" ").length < 2) return fail("Enter at least two names");
    if (!admissionDate) return fail("Admission date is required");
    if (!academicYear && !isEdit) return fail("No academic year is configured. Add one in school settings.");
    if (!isEdit && !dateOfBirth) return fail("Date of birth is required");
    if (genderMode === "askEachTime" && !gender) return fail("Select the learner's sex");
    if (!isEdit && !classId) return fail("Select a class");
    if (!isEdit && streams.length > 0 && !stream) return fail("Select a stream");
    if (!guardians[primaryIndex]?.phone) return fail("Guardian phone number is required");
    if (!isEdit && manualAdmission && !manualNumber.trim()) return fail("Enter the admission number");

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
          dormId: dormMode === "none" ? null : dormId || null,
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
          dormId: dormMode === "multiple" ? dormId || undefined : undefined,
          displayRole,
          admissionNumber: manualAdmission ? manualNumber.trim() : undefined,
          guardians,
          records,
          confirmDuplicate,
        });
        warnings = res.data.warnings || [];
        created = res.data.student;
        toast.success(`Student admitted: ${created.admissionNumber}`);

        // the learner already exists now, so a failure here must not look like a failed admission
        try {
          await API.patch(`/students/${created._id}/records`, { records });
        } catch (err) {
          toast.warn(`Official details not saved: ${err.response?.data?.message || "edit the learner to retry"}`);
        }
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

  const yearOptions = (
    <>
      <option value="">Select year…</option>
      {academicYears.map((y) => (
        <option key={y._id} value={y.year}>{y.year}</option>
      ))}
    </>
  );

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
            <select value={draftId} onChange={(e) => loadDraft(e.target.value)} className={inp}>
              <option value="">Resume a saved draft…</option>
              {drafts.map((d) => (
                <option key={d._id} value={d._id}>{d.label} ({new Date(d.updatedAt).toLocaleDateString()})</option>
              ))}
            </select>
          )}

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
              <select value={academicYear} onChange={(e) => { setAcademicYear(e.target.value); setYearTouched(true); }} className={inp}>
                {yearOptions}
              </select>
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
                <select value={gender} onChange={(e) => setGender(e.target.value)} className={inp}>
                  <option value="">Select…</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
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
                <select value={classId} onChange={(e) => { setClassId(e.target.value); setStream(""); }} className={inp}>
                  <option value="">Select class…</option>
                  {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
              {streams.length > 0 && (
                <div>
                  <label className={lbl}>Stream</label>
                  <select value={stream} onChange={(e) => setStream(e.target.value)} className={inp}>
                    <option value="">Select stream…</option>
                    {streams.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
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
                  <select value={cc.classId} onChange={(e) => setCc({ ...cc, classId: e.target.value, stream: "" })} className={inp}>
                    <option value="">New class…</option>
                    {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </select>
                  {ccStreams.length > 0 && (
                    <select value={cc.stream} onChange={(e) => setCc({ ...cc, stream: e.target.value })} className={inp}>
                      <option value="">New stream…</option>
                      {ccStreams.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  )}
                  <select value={cc.action} onChange={(e) => setCc({ ...cc, action: e.target.value })} className={inp}>
                    <option value="promoted">Promoted</option>
                    <option value="repeated">Repeated</option>
                    <option value="transferred">Transferred</option>
                  </select>
                  <select value={cc.year || currentYear} onChange={(e) => setCc({ ...cc, year: e.target.value })} className={inp}>
                    {yearOptions}
                  </select>
                  <button type="button" onClick={changeClass} disabled={ccSaving}
                    className="col-span-2 bg-slate-800 text-white text-xs font-bold py-2 rounded-lg disabled:opacity-60">
                    {ccSaving ? "Saving…" : "Confirm class change"}
                  </button>
                </div>
              )}
            </div>
          )}

          <div>
            <label className={lbl}>Parent / guardian phone</label>
            <input type="tel" required placeholder="0712 345 678 or +countrycode…"
              value={guardians[primaryIndex]?.phone || ""}
              onChange={(e) => updateGuardian(primaryIndex, "phone", e.target.value)} className={inp} />
          </div>

          <button type="button" onClick={() => setMore(!more)} className="text-xs font-semibold text-orange-600">
            {more ? "− Fewer details" : "+ More details"}
          </button>

          {more && (
            <div className="space-y-4 border-t border-slate-200 pt-3">
              <div>
                <label className={lbl}>Admission no.</label>
                <input
                  disabled={isEdit || !manualAdmission}
                  value={manualAdmission ? manualNumber : preview}
                  onChange={(e) => setManualNumber(e.target.value)}
                  placeholder="Auto-generated" className={inp} />
                {!isEdit && (
                  <label className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-1">
                    <input type="checkbox" checked={manualAdmission} className="accent-orange-500"
                      onChange={(e) => { setManualAdmission(e.target.checked); if (!manualNumber) setManualNumber(preview); }} />
                    Enter manually
                  </label>
                )}
              </div>

              {dormMode === "multiple" && (
                <div>
                  <label className={lbl}>Dorm</label>
                  <select value={dormId} onChange={(e) => setDormId(e.target.value)} className={inp}>
                    <option value="">No dorm (day scholar)</option>
                    {dorms
                      .filter((d) => d.genderRestriction === "any" || d.genderRestriction === effectiveGender)
                      .map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                  </select>
                </div>
              )}

              <div>
                <label className={lbl}>Display role (optional)</label>
                <input value={displayRole} onChange={(e) => setDisplayRole(e.target.value)} placeholder="e.g. Class President" className={inp} />
              </div>

              <div className="space-y-3">
                <label className={lbl}>Parents / guardians</label>
                {guardians.map((g, i) => (
                  <div key={i} className="bg-slate-50 border border-slate-200 rounded-lg p-3 grid grid-cols-2 gap-2">
                    <input placeholder="Full name" value={g.name} onChange={(e) => updateGuardian(i, "name", e.target.value)} className={inp} />
                    <input placeholder="Relationship" value={g.relationship} onChange={(e) => updateGuardian(i, "relationship", e.target.value)} className={inp} />
                    <input type="tel" placeholder="Phone" value={g.phone || ""} onChange={(e) => updateGuardian(i, "phone", e.target.value)} className={inp} />
                    <input type="email" placeholder="Email (optional)" value={g.email || ""} onChange={(e) => updateGuardian(i, "email", e.target.value)} className={inp} />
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

              {records ? (
                <LearnerRecordFields value={records} onChange={setRecords} />
              ) : (
                <p className="text-xs text-slate-500">Official details not loaded.</p>
              )}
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
