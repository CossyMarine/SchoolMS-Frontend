import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../../api/axios";
import { Chip, Card } from "./examKit";

const fail = (err) => toast.error(err.response?.data?.message || "Something went wrong");
const input = "w-full border border-slate-200 rounded-lg px-3 py-2 text-sm";
const LAYOUT = {
  title: "STUDENT REPORT CARD", logo: "", color: "#f97316", footer: "",
  signatures: ["Class teacher", "Principal", "Date"],
  showPositions: true, showPapers: true, showClassAverage: true, showPoints: true, showComments: true,
};
const TOGGLES = [["showPositions", "Positions"], ["showPapers", "Paper marks"], ["showClassAverage", "Class average"], ["showPoints", "Points"], ["showComments", "Teacher comments"]];

export default function ReportSettings() {
  const [tab, setTab] = useState("layout");
  const [classes, setClasses] = useState([]);
  const [years, setYears] = useState([]);
  const [layouts, setLayouts] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [classId, setClassId] = useState("");
  const [layout, setLayout] = useState(LAYOUT);
  const [form, setForm] = useState(null);

  const loadLayouts = () => API.get("/report-settings/layouts").then((r) => setLayouts(r.data.layouts)).catch(fail);
  const loadProfiles = () => API.get("/report-settings/profiles").then((r) => setProfiles(r.data.profiles)).catch(fail);
  useEffect(() => {
    loadLayouts();
    loadProfiles();
    API.get("/classes").then((r) => setClasses(r.data.classes)).catch(fail);
    API.get("/school-config").then((r) => setYears(r.data.school.academicYears || [])).catch(fail);
  }, []);
  useEffect(() => {
    const found = layouts.find((l) => (l.class || "") === classId) || layouts.find((l) => !l.class);
    setLayout({ ...LAYOUT, ...found });
  }, [layouts, classId]);

  const set = (change) => setLayout((l) => ({ ...l, ...change }));
  const upload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 65000) return toast.error("Use a PNG or JPEG under 65 KB");
    const reader = new FileReader();
    reader.onload = () => set({ logo: reader.result });
    reader.readAsDataURL(file);
  };
  const saveLayout = () =>
    API.put("/report-settings/layouts", { ...layout, classId: classId || null, signatures: layout.signatures.filter((s) => s.trim()) })
      .then(() => { toast.success("Layout saved"); loadLayouts(); }).catch(fail);

  const edit = (change) => setForm((f) => ({ ...f, ...change }));
  const band = (i, change) => edit({ bands: form.bands.map((b, j) => (j === i ? { ...b, ...change } : b)) });
  const saveProfile = () =>
    (form._id ? API.put(`/report-settings/profiles/${form._id}`, form) : API.post("/report-settings/profiles", form))
      .then(() => { toast.success("Profile saved"); setForm(null); loadProfiles(); }).catch(fail);
  const classChips = (on, onPick) => classes.map((c) => <Chip key={c._id} on={on(c._id)} onClick={() => onPick(c._id)}>{c.name}</Chip>);

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Chip on={tab === "layout"} onClick={() => setTab("layout")}>Report layout</Chip>
        <Chip on={tab === "knec"} onClick={() => setTab("knec")}>Official (KNEC) profiles</Chip>
      </div>

      {tab === "layout" && (
        <>
          <Card title="1. Which classes">
            <div className="flex flex-wrap gap-2">
              <Chip on={!classId} onClick={() => setClassId("")}>All classes</Chip>
              {classChips((id) => classId === id, setClassId)}
            </div>
          </Card>
          <Card title="2. Branding">
            <input className={input} placeholder="Report title" value={layout.title} onChange={(e) => set({ title: e.target.value })} />
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {layout.logo && <img src={layout.logo} alt="School logo" className="h-12" />}
              <input type="file" accept="image/png,image/jpeg" onChange={upload} />
              {layout.logo && <Chip onClick={() => set({ logo: "" })}>Remove logo</Chip>}
              <label className="flex items-center gap-2">Colour <input type="color" value={layout.color} onChange={(e) => set({ color: e.target.value })} /></label>
            </div>
            <input className={input} placeholder="Footer note" value={layout.footer} onChange={(e) => set({ footer: e.target.value })} />
            <input className={input} placeholder="Signature lines, separated by commas" value={layout.signatures.join(",")}
              onChange={(e) => set({ signatures: e.target.value.split(",") })} />
          </Card>
          <Card title="3. What to show">
            <div className="flex flex-wrap gap-2">
              {TOGGLES.map(([key, label]) => <Chip key={key} on={layout[key]} onClick={() => set({ [key]: !layout[key] })}>{layout[key] ? "✓ " : ""}{label}</Chip>)}
            </div>
          </Card>
          <Chip on onClick={saveLayout}>Save layout</Chip>
        </>
      )}

      {tab === "knec" && !form && (
        <>
          <p className="text-xs text-slate-500">Enter bands from the current official circular. Only a full administrator can change them.</p>
          <Chip on onClick={() => setForm({ name: "", authority: "KNEC", source: "", academicYear: years.find((y) => y.isCurrent)?.year || "", classes: [], bands: [{}, { min: 0 }], active: true })}>+ New profile</Chip>
          {profiles.map((p) => (
            <button key={p._id} onClick={() => setForm(p)} className="block w-full text-left bg-white border border-slate-200 rounded-2xl p-4">
              <b className="text-sm">{p.name}{!p.active && " (inactive)"}</b>
              <span className="block text-xs text-slate-500">{p.authority} · {p.academicYear} · {p.source}</span>
            </button>
          ))}
        </>
      )}

      {tab === "knec" && form && (
        <>
          <Card title="Profile">
            {[["name", "Name"], ["authority", "Authority"], ["source", "Circular or document reference"]].map(([key, label]) => (
              <input key={key} className={input} placeholder={label} value={form[key]} onChange={(e) => edit({ [key]: e.target.value })} />
            ))}
            <div className="flex flex-wrap gap-2">
              {years.map((y) => <Chip key={y.year} on={form.academicYear === y.year} onClick={() => edit({ academicYear: y.year })}>{y.year}</Chip>)}
            </div>
            <div className="flex flex-wrap gap-2">
              {classChips((id) => form.classes.includes(id), (id) => edit({ classes: form.classes.includes(id) ? form.classes.filter((x) => x !== id) : [...form.classes, id] }))}
            </div>
          </Card>
          <Card title="Bands">
            {form.bands.map((b, i) => (
              <div key={i} className="grid grid-cols-4 gap-2">
                {[["min", "From %"], ["grade", "Grade"], ["descriptor", "Meaning"], ["points", "Points"]].map(([key, label]) => (
                  <input key={key} className={input} placeholder={label} value={b[key] ?? ""} type={["min", "points"].includes(key) ? "number" : "text"}
                    onChange={(e) => band(i, { [key]: e.target.value === "" ? undefined : e.target.type === "number" ? Number(e.target.value) : e.target.value })} />
                ))}
              </div>
            ))}
            <Chip onClick={() => edit({ bands: [...form.bands, {}] })}>+ Add band</Chip>
          </Card>
          <div className="flex gap-2">
            <Chip on={form.active} onClick={() => edit({ active: !form.active })}>{form.active ? "Active" : "Inactive"}</Chip>
            <Chip onClick={() => setForm(null)}>Cancel</Chip>
            <Chip on onClick={saveProfile}>Save profile</Chip>
          </div>
        </>
      )}
    </div>
  );
}
