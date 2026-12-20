// src/components/admin/SettingsTab.jsx
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import AdmissionSettingsModal from "./AdmissionSettingsModal";
import AcademicYearsSection from "./settings/AcademicYearsSection";
import FeeTypesSection from "./settings/FeeTypesSection";
import ActivityLogSection from "./settings/ActivityLogSection";

const card = "bg-white rounded-xl border border-slate-200";
const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";
const saveBtn =
  "px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-lg disabled:opacity-60";

const SECTIONS = [
  { key: "profile", label: "School profile", icon: "fa-school" },
  { key: "academic", label: "Academic calendar", icon: "fa-calendar-days" },
  { key: "fees", label: "Fee types", icon: "fa-receipt" },
  { key: "admissions", label: "Admissions", icon: "fa-user-plus" },
  { key: "grading", label: "Grading & numbering", icon: "fa-ranking-star" },
  { key: "security", label: "Security", icon: "fa-lock" },
  { key: "activity", label: "Activity log", icon: "fa-clock-rotate-left" },
];

export default function SettingsTab() {
  const [section, setSection] = useState("profile");
  const [school, setSchool] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await API.get("/school-config");
      setSchool(res.data.school);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load settings");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="text-xs text-slate-500">School profile, academic calendar, fees, grading and security</p>
      </div>

      <div className="grid md:grid-cols-[210px_1fr] gap-5 items-start">
        <nav className={`${card} p-2 flex md:flex-col gap-1 overflow-x-auto`}>
          {SECTIONS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSection(s.key)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap text-left ${
                section === s.key ? "bg-orange-50 text-orange-600" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <i className={`fa-solid ${s.icon} w-4 text-center`} />
              {s.label}
            </button>
          ))}
        </nav>

        <div className="min-w-0">
          {section === "activity" ? (
            <ActivityLogSection />
          ) : error && !school ? (
            <div className={`${card} p-10 text-center text-sm text-red-600`}>{error}</div>
          ) : !school ? (
            <div className={`${card} p-10 text-center text-sm text-slate-400`}>Loading settings…</div>
          ) : (
            <>
              {section === "profile" && <ProfileSection key={school.updatedAt} school={school} onSaved={load} />}
              {section === "academic" && <AcademicYearsSection school={school} onChanged={load} />}
              {section === "fees" && <FeeTypesSection school={school} onChanged={load} />}
              {section === "admissions" && <AdmissionsSection school={school} onChanged={load} />}
              {section === "grading" && <GradingSection key={school.updatedAt} school={school} onSaved={load} />}
              {section === "security" && <SecuritySection />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({ title, sub, children }) {
  return (
    <div className={`${card} p-5`}>
      <h3 className="font-bold text-sm">{title}</h3>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

/* ----------------------------- school profile ----------------------------- */

const TYPES = [
  ["primary", "Primary"],
  ["jss", "Junior (JSS)"],
  ["secondary", "Secondary"],
  ["academy", "Academy"],
];

function ProfileSection({ school, onSaved }) {
  const [form, setForm] = useState({
    name: school.name || "",
    motto: school.motto || "",
    address: school.address || "",
    phone: school.phone || "",
    email: school.email || "",
    logoUrl: school.logoUrl || "",
    vision: school.vision || "",
    mission: school.mission || "",
  });
  const [types, setTypes] = useState(school.schoolType || []);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleType = (t) => setTypes((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]));

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("School name is required");
    setSaving(true);
    try {
      await API.patch("/settings/profile", { ...form, schoolType: types });
      toast.success("School profile saved");
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section title="School profile" sub="Shown on the public landing page, receipts and reports.">
      <form onSubmit={save} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={lbl}>School name</label>
            <input value={form.name} onChange={set("name")} className={inp} />
          </div>
          <div>
            <label className={lbl}>Motto</label>
            <input value={form.motto} onChange={set("motto")} placeholder="e.g. Excellence in all we do" className={inp} />
          </div>
        </div>

        <div>
          <label className={lbl}>School type</label>
          <div className="flex flex-wrap gap-2">
            {TYPES.map(([key, label]) => (
              <button
                type="button"
                key={key}
                onClick={() => toggleType(key)}
                className={`px-3 py-1.5 rounded-full border text-xs font-semibold ${
                  types.includes(key) ? "bg-orange-500 border-orange-500 text-white" : "bg-white border-slate-300 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={lbl}>Phone</label>
            <input type="tel" value={form.phone} onChange={set("phone")} className={inp} />
          </div>
          <div>
            <label className={lbl}>Email</label>
            <input type="email" value={form.email} onChange={set("email")} className={inp} />
          </div>
        </div>

        <div>
          <label className={lbl}>Address</label>
          <input value={form.address} onChange={set("address")} className={inp} />
        </div>

        <div>
          <label className={lbl}>Logo URL</label>
          <div className="flex items-center gap-3">
            <input value={form.logoUrl} onChange={set("logoUrl")} placeholder="https://…" className={inp} />
            {form.logoUrl && (
              <img src={form.logoUrl} alt="" className="w-10 h-10 rounded-lg object-contain border border-slate-200" onError={(e) => (e.currentTarget.style.display = "none")} />
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className={lbl}>Vision</label>
            <textarea rows={3} value={form.vision} onChange={set("vision")} className={inp} />
          </div>
          <div>
            <label className={lbl}>Mission</label>
            <textarea rows={3} value={form.mission} onChange={set("mission")} className={inp} />
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-200">
          <button type="submit" disabled={saving} className={saveBtn}>{saving ? "Saving…" : "Save profile"}</button>
        </div>
      </form>
    </Section>
  );
}

/* ----------------------------- admissions ----------------------------- */

function AdmissionsSection({ school, onChanged }) {
  const [open, setOpen] = useState(false);
  const a = school.admissionSettings || {};
  const gender = { askEachTime: "Ask for each student", allMale: "All-male school", allFemale: "All-female school" }[a.genderMode || "askEachTime"];
  const dorm = { none: "No dorms (day school)", single: "One dorm, auto-assigned", multiple: "Multiple dorms, chosen per student" }[a.dormMode || "none"];

  return (
    <Section title="Admissions" sub="Controls how the admission form behaves.">
      <dl className="divide-y divide-slate-100 text-xs">
        <div className="flex justify-between py-2.5"><dt className="text-slate-500">Gender at admission</dt><dd className="font-semibold">{gender}</dd></div>
        <div className="flex justify-between py-2.5"><dt className="text-slate-500">Dorm assignment</dt><dd className="font-semibold">{dorm}</dd></div>
      </dl>
      <button onClick={() => setOpen(true)} className={`${saveBtn} mt-4`}>
        <i className="fa-solid fa-sliders mr-1.5" />Configure admissions &amp; dorms
      </button>
      {open && (
        <AdmissionSettingsModal
          onClose={() => {
            setOpen(false);
            onChanged();
          }}
        />
      )}
    </Section>
  );
}

/* ----------------------------- grading + numbering ----------------------------- */

const GRADING = [
  { key: "percentage", title: "Percentage (A–E)", desc: "A ≥ 80 · B ≥ 70 · C ≥ 60 · D ≥ 50 · E below 50" },
  { key: "cbc", title: "CBC performance levels", desc: "EE ≥ 80 · ME ≥ 60 · AE ≥ 40 · BE below 40" },
];

// mirrors utils/admissionNumber.js so the preview matches what the server generates
const previewAdmission = (format, year, seq = 7) => {
  const f = format.trim() || "ADM-{YEAR}-{SEQ}";
  let out = f.replace(/\{SEQ(?::(\d+))?\}|\{YEAR\}/g, (m, pad) =>
    m === "{YEAR}" ? year : String(seq).padStart(pad ? parseInt(pad, 10) : 0, "0")
  );
  if (!/\{SEQ/.test(f)) out += `-${String(seq).padStart(3, "0")}`;
  return out;
};

function GradingSection({ school, onSaved }) {
  const [grading, setGrading] = useState(school.gradingSystem === "cbc" ? "cbc" : "percentage");
  const [format, setFormat] = useState(school.admissionNumberFormat || "ADM-{YEAR}-{SEQ}");
  const [saving, setSaving] = useState(false);

  const year = (school.academicYears || []).find((y) => y.isCurrent)?.year || String(new Date().getFullYear());

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.patch("/settings/system", { gradingSystem: grading, admissionNumberFormat: format });
      toast.success("Settings saved");
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <Section title="Grading system" sub="Applies to marks entered from now on. Marks already entered keep the grade they were given.">
        <div className="grid sm:grid-cols-2 gap-3">
          {GRADING.map((g) => (
            <button
              type="button"
              key={g.key}
              onClick={() => setGrading(g.key)}
              className={`text-left rounded-xl border p-4 ${
                grading === g.key ? "border-orange-400 ring-2 ring-orange-200 bg-orange-50/40" : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <p className="text-sm font-bold">{g.title}</p>
              <p className="text-[11px] text-slate-500 mt-1">{g.desc}</p>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Admission number format" sub="Used when admission numbers are auto-generated. Existing students keep their numbers.">
        <input value={format} onChange={(e) => setFormat(e.target.value)} className={inp} placeholder="ADM-{YEAR}-{SEQ:3}" />
        <div className="flex flex-wrap gap-2 mt-2">
          {["{YEAR}", "{SEQ}", "{SEQ:3}", "{SEQ:4}"].map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setFormat((f) => f + t)}
              className="text-[11px] font-mono font-semibold px-2 py-1 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              + {t}
            </button>
          ))}
          <button type="button" onClick={() => setFormat("ADM-{YEAR}-{SEQ:3}")} className="text-[11px] font-semibold px-2 py-1 text-orange-600">
            Reset
          </button>
        </div>
        <p className="text-xs text-slate-500 mt-3">
          Preview: <b className="font-mono text-slate-800">{previewAdmission(format, year)}</b>
          <span className="text-slate-400"> · {"{SEQ:3}"} pads to 3 digits (007)</span>
        </p>
      </Section>

      <div className="flex justify-end">
        <button type="submit" disabled={saving} className={saveBtn}>{saving ? "Saving…" : "Save changes"}</button>
      </div>
    </form>
  );
}

/* ----------------------------- security ----------------------------- */

function SecuritySection() {
  const { user } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmNext, setConfirmNext] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (next.length < 8) return toast.error("New password must be at least 8 characters");
    if (next !== confirmNext) return toast.error("The two new passwords don't match");
    setSaving(true);
    try {
      await API.patch("/settings/account/password", { currentPassword: current, newPassword: next });
      toast.success("Password updated");
      setCurrent(""); setNext(""); setConfirmNext("");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update password");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section title="Security" sub={`Signed in as ${user?.fullName || "admin"}${user?.email ? ` · ${user.email}` : user?.phone ? ` · ${user.phone}` : ""}`}>
      <form onSubmit={save} className="space-y-4 max-w-sm">
        <div>
          <label className={lbl}>Current password</label>
          <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inp} />
        </div>
        <div>
          <label className={lbl}>New password</label>
          <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={inp} />
          <p className="text-[10px] text-slate-400 mt-1">At least 8 characters.</p>
        </div>
        <div>
          <label className={lbl}>Confirm new password</label>
          <input type="password" autoComplete="new-password" value={confirmNext} onChange={(e) => setConfirmNext(e.target.value)} className={inp} />
        </div>
        <button type="submit" disabled={saving || !current || !next} className={saveBtn}>
          {saving ? "Updating…" : "Update password"}
        </button>
      </form>
    </Section>
  );
}
