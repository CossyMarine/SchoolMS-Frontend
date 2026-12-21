// src/components/admin/StudentFormModal.jsx
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import Select from "../../ui/Select";

const emptyGuardian = () => ({
  name: "", relationship: "", phone: "", email: "", isPrimaryContact: false, createLogin: false,
});

// streams are stored as { _id, name, capacity }; older data may be plain strings
const streamNames = (c) => (c?.streams || []).map((s) => (typeof s === "string" ? s : s.name));

const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500 disabled:bg-slate-100 disabled:text-slate-500";
const inpSm =
  "w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";

export default function StudentFormModal({ student, classes, schoolConfig, onClose, onSaved }) {
  const isEdit = !!student;
  const admissionSettings = schoolConfig?.admissionSettings || {};
  const genderMode = admissionSettings.genderMode || "askEachTime";
  const dormMode = admissionSettings.dormMode || "none";

  const academicYears = schoolConfig?.academicYears || [];
  const currentYear = academicYears.find((y) => y.isCurrent)?.year || academicYears[0]?.year || "";

  const [firstName, setFirstName] = useState(student?.firstName || "");
  const [lastName, setLastName] = useState(student?.lastName || "");
  const [dateOfBirth, setDateOfBirth] = useState(student?.dateOfBirth?.slice(0, 10) || "");
  const [gender, setGender] = useState(student?.gender || "");
  const [classId, setClassId] = useState(student?.class?._id || student?.class || "");
  const [stream, setStream] = useState(student?.stream || "");
  const [dormId, setDormId] = useState(student?.dorm?._id || student?.dorm || "");
  const [displayRole, setDisplayRole] = useState(student?.displayRole || "");
  const [academicYear, setAcademicYear] = useState(student?.enrolledAcademicYear || currentYear);
  const [guardians, setGuardians] = useState(
    student?.guardians?.length
      ? student.guardians.map((g) => ({ ...g, createLogin: false }))
      : [emptyGuardian()]
  );

  const [manualAdmission, setManualAdmission] = useState(false);
  const [admissionPreview, setAdmissionPreview] = useState(student?.admissionNumber || "");
  const [manualAdmissionValue, setManualAdmissionValue] = useState("");
  const [dorms, setDorms] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // ---- Class / stream change (edit mode only) ----
  const [classChangeOpen, setClassChangeOpen] = useState(false);
  const [ccClassId, setCcClassId] = useState("");
  const [ccStream, setCcStream] = useState("");
  const [ccAction, setCcAction] = useState("promoted");
  const [ccAcademicYear, setCcAcademicYear] = useState(currentYear);
  const [ccSaving, setCcSaving] = useState(false);

  const selectedClass = useMemo(() => classes.find((c) => c._id === classId), [classes, classId]);
  const ccSelectedClass = useMemo(() => classes.find((c) => c._id === ccClassId), [classes, ccClassId]);
  const selectedStreams = streamNames(selectedClass);
  const ccStreams = streamNames(ccSelectedClass);

  // schoolConfig loads asynchronously in the parent; pick the year up once it arrives
  useEffect(() => {
    if (!academicYear && currentYear) setAcademicYear(currentYear);
    if (!ccAcademicYear && currentYear) setCcAcademicYear(currentYear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentYear]);

  useEffect(() => {
    if (dormMode !== "none") {
      API.get("/dorms")
        .then((res) => setDorms(res.data.dorms.filter((d) => d.isActive)))
        .catch(() => {});
    }
  }, [dormMode]);

  useEffect(() => {
    if (isEdit || !academicYear) return;
    API.get("/students/next-admission-number", { params: { academicYear } })
      .then((res) => setAdmissionPreview(res.data.admissionNumber))
      .catch(() => setAdmissionPreview(""));
  }, [academicYear, isEdit]);

  // Auto-assign the sole dorm when mode is "single"
  useEffect(() => {
    if (dormMode === "single" && dorms.length > 0 && !dormId) setDormId(dorms[0]._id);
  }, [dormMode, dorms, dormId]);

  const effectiveGender =
    genderMode === "allMale" ? "male" : genderMode === "allFemale" ? "female" : gender;

  const availableDorms = dorms.filter(
    (d) => d.genderRestriction === "any" || d.genderRestriction === effectiveGender
  );

  const toggleManual = (checked) => {
    setManualAdmission(checked);
    // start from the suggested number so the box is never confusingly empty
    if (checked && !manualAdmissionValue) setManualAdmissionValue(admissionPreview || "");
  };

  const updateGuardian = (index, field, value) =>
    setGuardians((prev) => prev.map((g, i) => (i === index ? { ...g, [field]: value } : g)));
  const setPrimaryGuardian = (index) =>
    setGuardians((prev) => prev.map((g, i) => ({ ...g, isPrimaryContact: i === index })));
  const addGuardian = () => setGuardians((prev) => [...prev, emptyGuardian()]);
  const removeGuardian = (index) => setGuardians((prev) => prev.filter((_, i) => i !== index));

  const fail = (msg) => {
    setError(msg);
    toast.error(msg);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isEdit && !academicYear) {
      return fail("No academic year is configured. Add one in the school settings first.");
    }
    if (!isEdit && manualAdmission && !manualAdmissionValue.trim()) {
      return fail("Enter an admission number, or untick “Enter manually” to auto-generate one.");
    }
    if (!isEdit && selectedStreams.length > 0 && !stream) {
      return fail(`${selectedClass.name} has streams — please select one`);
    }
    if (genderMode === "askEachTime" && !gender) {
      return fail("Please select a gender");
    }
    if (!guardians.some((g) => g.name && g.phone)) {
      return fail("At least one guardian with a name and phone number is required");
    }

    setSaving(true);
    let res;
    try {
      if (isEdit) {
        await API.patch(`/students/${student._id}`, {
          firstName, lastName, dateOfBirth, gender: effectiveGender, displayRole,
          dormId: dormMode === "none" ? null : dormId || null,
        });
        await API.patch(`/students/${student._id}/guardians`, { guardians });
        toast.success("Student updated");
      } else {
        res = await API.post("/students", {
          firstName, lastName, dateOfBirth,
          gender: genderMode === "askEachTime" ? gender : undefined,
          classId,
          stream: stream || undefined,
          dormId: dormMode === "multiple" ? dormId || undefined : undefined,
          displayRole,
          admissionNumber: manualAdmission ? manualAdmissionValue.trim() : undefined,
          academicYear,
          guardians,
        });
        toast.success("Student admitted");
      }
      onSaved(res?.data.student);
      onClose();
    } catch (err) {
      fail(err.response?.data?.message || "Failed to save student");
    } finally {
      setSaving(false);
    }
  };

  const handleClassChange = async (e) => {
    e.preventDefault();
    if (!ccClassId) return toast.error("Select a class");
    if (ccStreams.length > 0 && !ccStream) {
      return toast.error(`${ccSelectedClass.name} has streams — please select one`);
    }
    if (!ccAcademicYear) return toast.error("Academic year is required");

    setCcSaving(true);
    try {
      await API.post(`/students/${student._id}/class-change`, {
        newClassId: ccClassId,
        newStream: ccStream || undefined,
        academicYear: ccAcademicYear,
        action: ccAction,
      });
      toast.success(`Student ${ccAction}`);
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
      {academicYears.length === 0 && <option value="">No academic years configured</option>}
      {academicYears.map((y) => (
        <option key={y._id} value={y.year}>{y.year}</option>
      ))}
    </>
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg p-6 border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold">{isEdit ? "Edit student" : "Admit new student"}</h3>
            <p className="text-xs text-slate-500">Core demographic and registration details.</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark text-xl" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg px-3 py-2">
              <i className="fa-solid fa-circle-exclamation mr-1.5" />{error}
            </div>
          )}

          {/* admission no + year */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={lbl}>Admission no.</label>
              {isEdit ? (
                <input disabled value={student.admissionNumber} className={inp} />
              ) : (
                <div className="space-y-1">
                  <input
                    disabled={!manualAdmission}
                    value={manualAdmission ? manualAdmissionValue : admissionPreview}
                    onChange={(e) => setManualAdmissionValue(e.target.value)}
                    placeholder="Auto-generated"
                    className={inp}
                  />
                  <label className="flex items-center gap-1.5 text-[10px] text-slate-500">
                    <input
                      type="checkbox"
                      checked={manualAdmission}
                      onChange={(e) => toggleManual(e.target.checked)}
                      className="accent-orange-500"
                    />
                    Enter manually instead
                  </label>
                </div>
              )}
            </div>
            <div>
              <label className={lbl}>Academic year</label>
              <Select disabled={isEdit} value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className={inp}>
                {yearOptions}
              </Select>
            </div>
          </div>

          {/* names */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={lbl}>First name</label>
              <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inp} />
            </div>
            <div>
              <label className={lbl}>Last name</label>
              <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className={inp} />
            </div>
          </div>

          {/* dob + gender */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={lbl}>Date of birth</label>
              <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className={inp} />
            </div>
            <div>
              <label className={lbl}>Gender</label>
              {genderMode === "askEachTime" ? (
                <Select required value={gender} onChange={(e) => setGender(e.target.value)} className={inp}>
                  <option value="">Select…</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </Select>
              ) : (
                <div className="w-full px-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-xs text-slate-500 capitalize">
                  {effectiveGender} (school-wide setting)
                </div>
              )}
            </div>
          </div>

          {/* class + stream (new students) */}
          {!isEdit && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={lbl}>Class</label>
                <Select
                  required
                  value={classId}
                  onChange={(e) => { setClassId(e.target.value); setStream(""); }}
                  className={inp}
                >
                  <option value="">Select class…</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </Select>
              </div>
              {selectedStreams.length > 0 && (
                <div>
                  <label className={lbl}>Stream</label>
                  <Select required value={stream} onChange={(e) => setStream(e.target.value)} className={inp}>
                    <option value="">Select stream…</option>
                    {selectedStreams.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </Select>
                </div>
              )}
            </div>
          )}

          {/* class change (edit) */}
          {isEdit && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] text-slate-500">
                  Class:{" "}
                  <span className="font-semibold text-slate-800">
                    {student.class?.name}{student.stream ? ` ${student.stream}` : ""}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => setClassChangeOpen((v) => !v)}
                  className="text-[11px] font-semibold text-orange-600 hover:text-orange-700"
                >
                  {classChangeOpen ? "Cancel" : "Promote / transfer"}
                </button>
              </div>

              {classChangeOpen && (
                <div className="mt-3 pt-3 border-t border-slate-200 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">New class</label>
                      <Select
                        value={ccClassId}
                        onChange={(e) => { setCcClassId(e.target.value); setCcStream(""); }}
                        className={inpSm}
                      >
                        <option value="">Select class…</option>
                        {classes.map((c) => (
                          <option key={c._id} value={c._id}>{c.name}</option>
                        ))}
                      </Select>
                    </div>
                    {ccStreams.length > 0 && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">New stream</label>
                        <Select value={ccStream} onChange={(e) => setCcStream(e.target.value)} className={inpSm}>
                          <option value="">Select stream…</option>
                          {ccStreams.map((name) => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </Select>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Reason</label>
                      <Select value={ccAction} onChange={(e) => setCcAction(e.target.value)} className={inpSm}>
                        <option value="promoted">Promoted</option>
                        <option value="repeated">Repeated</option>
                        <option value="transferred">Transferred</option>
                      </Select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Academic year</label>
                      <Select value={ccAcademicYear} onChange={(e) => setCcAcademicYear(e.target.value)} className={inpSm}>
                        {yearOptions}
                      </Select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleClassChange}
                    disabled={ccSaving}
                    className="w-full bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold py-2 rounded-lg disabled:opacity-60"
                  >
                    {ccSaving ? "Saving…" : "Confirm class change"}
                  </button>
                  <p className="text-[10px] text-slate-400">
                    This saves immediately and is recorded in the student's class history.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* dorm */}
          {dormMode !== "none" && (
            <div>
              <label className={lbl}>Dorm</label>
              {dormMode === "single" ? (
                <div className="w-full px-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-xs text-slate-500">
                  {dorms[0]?.name || "No dorm configured yet"}
                </div>
              ) : (
                <Select value={dormId} onChange={(e) => setDormId(e.target.value)} className={inp}>
                  <option value="">No dorm (day scholar)</option>
                  {availableDorms.map((d) => (
                    <option key={d._id} value={d._id}>{d.name}</option>
                  ))}
                </Select>
              )}
            </div>
          )}

          {/* display role */}
          <div>
            <label className={lbl}>Display role (optional)</label>
            <input
              value={displayRole}
              onChange={(e) => setDisplayRole(e.target.value)}
              placeholder="e.g. Class President, Head Girl"
              className={inp}
            />
            <p className="text-[10px] text-slate-400 mt-1">Display only — does not grant any system access.</p>
          </div>

          {/* guardians */}
          <div className="border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-bold text-slate-600 uppercase">Parents / guardians</label>
              <button type="button" onClick={addGuardian} className="text-[11px] font-semibold text-orange-600 hover:text-orange-700">
                + Add guardian
              </button>
            </div>
            <div className="space-y-3">
              {guardians.map((g, i) => (
                <div key={i} className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input placeholder="Full name" value={g.name} onChange={(e) => updateGuardian(i, "name", e.target.value)} className={inpSm} />
                    <input placeholder="Relationship" value={g.relationship} onChange={(e) => updateGuardian(i, "relationship", e.target.value)} className={inpSm} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="tel" placeholder="Phone" value={g.phone} onChange={(e) => updateGuardian(i, "phone", e.target.value)} className={inpSm} />
                    <input type="email" placeholder="Email (optional)" value={g.email} onChange={(e) => updateGuardian(i, "email", e.target.value)} className={inpSm} />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-[10px] text-slate-600">
                      <input type="radio" name="primaryGuardian" checked={!!g.isPrimaryContact} onChange={() => setPrimaryGuardian(i)} className="accent-orange-500" />
                      Primary contact
                    </label>
                    <label className="flex items-center gap-1.5 text-[10px] text-slate-600">
                      <input type="checkbox" checked={!!g.createLogin} onChange={(e) => updateGuardian(i, "createLogin", e.target.checked)} className="accent-orange-500" />
                      Create parent login
                    </label>
                    {guardians.length > 1 && (
                      <button type="button" onClick={() => removeGuardian(i)} className="text-slate-400 hover:text-red-600">
                        <i className="fa-solid fa-trash text-xs" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-lg disabled:opacity-60">
              {saving ? "Saving…" : isEdit ? "Save changes" : "Save student"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
