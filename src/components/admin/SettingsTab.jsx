// src/components/admin/SettingsTab.jsx
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import AdmissionSettingsModal from "./AdmissionSettingsModal";
import AcademicYearsSection from "./settings/AcademicYearsSection";
import AccountCard from "./settings/AccountCard";
import ActivityLogSection from "./settings/ActivityLogSection";

const card = "bg-white rounded-2xl border border-slate-200";
const lbl = "block text-sm font-semibold text-slate-700 mb-1";
const inp =
  "w-full px-3 py-2.5 border border-slate-300 rounded-xl text-base bg-white focus:outline-none focus:border-orange-500";
const saveBtn =
  "min-h-[44px] px-5 text-sm font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-xl disabled:opacity-60";

const SECTIONS = [
  { key: "profile", label: "School profile", icon: "fa-school" },
  { key: "academic", label: "Academic calendar", icon: "fa-calendar-days" },
  { key: "admissions", label: "Admissions", icon: "fa-user-plus" },
  { key: "grading", label: "Grading & numbering", icon: "fa-ranking-star" },
  { key: "security", label: "Security", icon: "fa-lock" },
  { key: "activity", label: "Activity log", icon: "fa-clock-rotate-left" },
];

export default function SettingsTab() {
  const [section, setSection] = useState("profile");
  const [school, setSchool] = useState(null);
  const [error, setError] = useState("");
  const contentRef = useRef(null);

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

  const open = (key) => {
    setSection(key);
    requestAnimationFrame(() => contentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Settings</h2>

      <AccountCard onPassword={() => open("security")} />

      <nav className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            onClick={() => open(s.key)}
            aria-current={section === s.key ? "page" : undefined}
            className={`flex items-center gap-3 p-3 min-h-[64px] rounded-2xl border text-sm font-semibold text-left ${
              section === s.key
                ? "bg-orange-100 border-orange-200 text-orange-900"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center ${section === s.key ? "bg-orange-600 text-white" : "bg-slate-100"}`}>
              <i className={`fa-solid ${s.icon}`} />
            </span>
            {s.label}
          </button>
        ))}
      </nav>

      <div ref={contentRef} className="min-w-0 scroll-mt-16">
        {section === "activity" ? (
          <ActivityLogSection />
        ) : section === "security" ? (
          <SecuritySection />
        ) : error && !school ? (
          <div className={`${card} p-10 text-center text-sm text-red-600`}>{error}</div>
        ) : !school ? (
          <div className={`${card} p-10 text-center text-sm text-slate-500`}>Loading settings…</div>
        ) : (
          <>
            {section === "profile" && <ProfileSection key={school._id} school={school} onSaved={load} />}
            {section === "academic" && <AcademicYearsSection school={school} onChanged={load} />}
            {section === "admissions" && <AdmissionsSection school={school} onChanged={load} />}
            {section === "grading" && <GradingSection key={school.updatedAt} school={school} onSaved={load} />}
          </>
        )}
      </div>
    </div>
  );
}

function Section({ title, sub, children }) {
  return (
    <div className={`${card} p-5`}>
      <h3 className="font-bold text-lg">{title}</h3>
      {sub && <p className="text-sm text-slate-500">{sub}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className={lbl}>{label}</span>
      {children}
    </label>
  );
}

/* ----------------------------- school profile ----------------------------- */

const TYPES = [
  ["primary", "Primary"],
  ["jss", "Junior (JSS)"],
  ["secondary", "Secondary"],
  ["academy", "Academy"],
];

function LogoPicker({ url, onUploaded }) {
  const [uploading, setUploading] = useState(false);

  const pick = async (e) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      input.value = "";
      return toast.error("Max file size is 5MB");
    }
    const data = new FormData();
    data.append("logo", file);
    setUploading(true);
    try {
      const res = await API.post("/settings/logo", data);
      toast.success("Logo saved");
      onUploaded(res.data.url);
    } catch (err) {
      toast.error(err.response?.data?.message || "Logo upload failed");
    } finally {
      setUploading(false);
      input.value = "";
    }
  };

  return (
    <div>
      <p className={lbl}>School logo</p>
      <div className="flex items-center gap-4">
        <div className="w-20 h-20 shrink-0 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden">
          {url ? (
            <img src={url} alt="School logo" className="w-full h-full object-contain" />
          ) : (
            <i className="fa-solid fa-image text-2xl text-slate-300" />
          )}
        </div>
        {/* no "capture" attribute, so phones offer the gallery */}
        <label className={`${saveBtn} inline-flex items-center gap-2 cursor-pointer focus-within:ring-4 focus-within:ring-orange-200 ${uploading ? "opacity-60 pointer-events-none" : ""}`}>
          <i className={`fa-solid ${uploading ? "fa-circle-notch fa-spin" : "fa-images"}`} />
          {uploading ? "Uploading…" : "Upload from gallery"}
          <input type="file" accept="image/*" onChange={pick} disabled={uploading} className="sr-only" />
        </label>
      </div>
    </div>
  );
}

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

  const logoUploaded = (logoUrl) => {
    setForm((f) => ({ ...f, logoUrl }));
    onSaved();
  };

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
        <LogoPicker url={form.logoUrl} onUploaded={logoUploaded} />

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="School name">
            <input value={form.name} onChange={set("name")} className={inp} />
          </Field>
          <Field label="Motto">
            <input value={form.motto} onChange={set("motto")} placeholder="e.g. Excellence in all we do" className={inp} />
          </Field>
        </div>

        <div>
          <p className={lbl}>School type</p>
          <div className="flex flex-wrap gap-2">
            {TYPES.map(([key, label]) => (
              <button
                type="button"
                key={key}
                onClick={() => toggleType(key)}
                aria-pressed={types.includes(key)}
                className={`px-4 py-2 rounded-full border text-sm font-semibold ${
                  types.includes(key) ? "bg-orange-600 border-orange-600 text-white" : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Phone">
            <input type="tel" value={form.phone} onChange={set("phone")} className={inp} />
          </Field>
          <Field label="Email">
            <input type="email" value={form.email} onChange={set("email")} className={inp} />
          </Field>
        </div>

        <Field label="Address">
          <input value={form.address} onChange={set("address")} className={inp} />
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Vision">
            <textarea rows={3} value={form.vision} onChange={set("vision")} className={inp} />
          </Field>
          <Field label="Mission">
            <textarea rows={3} value={form.mission} onChange={set("mission")} className={inp} />
          </Field>
        </div>

        <button type="submit" disabled={saving} className={`${saveBtn} w-full sm:w-auto`}>
          {saving ? "Saving…" : "Save profile"}
        </button>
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
      <dl className="divide-y divide-slate-100 text-sm">
        <div className="flex justify-between gap-4 py-3"><dt className="text-slate-500">Gender at admission</dt><dd className="font-semibold text-right">{gender}</dd></div>
        <div className="flex justify-between gap-4 py-3"><dt className="text-slate-500">Dorm assignment</dt><dd className="font-semibold text-right">{dorm}</dd></div>
      </dl>
      <button onClick={() => setOpen(true)} className={`${saveBtn} mt-4`}>
        <i className="fa-solid fa-sliders mr-2" />Configure admissions &amp; dorms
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
    <form onSubmit={save} className="space-y-4">
      <Section title="Grading system" sub="Applies to marks entered from now on. Marks already entered keep the grade they were given.">
        <div className="grid sm:grid-cols-2 gap-3">
          {GRADING.map((g) => (
            <button
              type="button"
              key={g.key}
              onClick={() => setGrading(g.key)}
              aria-pressed={grading === g.key}
              className={`text-left rounded-2xl border p-4 ${
                grading === g.key ? "border-orange-400 ring-2 ring-orange-200 bg-orange-50" : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <p className="text-base font-bold">{g.title}</p>
              <p className="text-sm text-slate-500 mt-1">{g.desc}</p>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Admission number format" sub="Used when admission numbers are auto-generated. Existing students keep their numbers.">
        <input value={format} onChange={(e) => setFormat(e.target.value)} className={inp} placeholder="ADM-{YEAR}-{SEQ:3}" aria-label="Admission number format" />
        <div className="flex flex-wrap gap-2 mt-3">
          {["{YEAR}", "{SEQ}", "{SEQ:3}", "{SEQ:4}"].map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setFormat((f) => f + t)}
              className="text-sm font-mono font-semibold px-3 py-2 border border-slate-300 rounded-xl hover:bg-slate-50"
            >
              + {t}
            </button>
          ))}
          <button type="button" onClick={() => setFormat("ADM-{YEAR}-{SEQ:3}")} className="text-sm font-semibold px-3 py-2 text-orange-700">
            Reset
          </button>
        </div>
        <p className="text-sm text-slate-500 mt-3">
          Preview: <b className="font-mono text-slate-900">{previewAdmission(format, year)}</b>
          <span className="block">{"{SEQ:3}"} pads to 3 digits (007)</span>
        </p>
      </Section>

      <button type="submit" disabled={saving} className={`${saveBtn} w-full sm:w-auto`}>
        {saving ? "Saving…" : "Save changes"}
      </button>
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
    <Section title="Change password" sub={`Signed in as ${user?.fullName || "admin"}`}>
      <form onSubmit={save} className="space-y-4 max-w-sm">
        <Field label="Current password">
          <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inp} />
        </Field>
        <Field label="New password (at least 8 characters)">
          <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={inp} />
        </Field>
        <Field label="Confirm new password">
          <input type="password" autoComplete="new-password" value={confirmNext} onChange={(e) => setConfirmNext(e.target.value)} className={inp} />
        </Field>
        <button type="submit" disabled={saving || !current || !next} className={`${saveBtn} w-full`}>
          {saving ? "Updating…" : "Update password"}
        </button>
      </form>
    </Section>
  );
}
