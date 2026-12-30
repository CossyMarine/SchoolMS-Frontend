// components/Kitchen/FoodFormModal.jsx — add or edit a food, its packs and photos
import { useState } from "react";
import { toast } from "react-toastify";
import imageCompression from "browser-image-compression";
import API from "../../api/axios";
import { Modal, inp, btn, oops } from "../library/kit";

const PRESETS = [["Dozen", 12], ["Pack", 6], ["Box", 12], ["Carton", 24], ["Crate", 24], ["Tray", 30], ["Bale", 10], ["Bag", 25], ["Sack", 50], ["Tin", 12]];
const UNITS = ["kg", "litres", "loaves", "pieces", "korogoro"];
const chip = (on) => `min-h-[40px] rounded-full px-4 text-sm font-bold ${
  on ? "bg-brand-dark text-white" : "border border-slate-300 bg-white hover:border-orange-500"}`;
const newPack = (name = "", size = 1, custom = false) => ({
  key: Math.random().toString(36).slice(2), name, size, custom, price: "", imageUrl: "", imagePublicId: "",
});
const isPreset = (name) => PRESETS.some(([n]) => n.toLowerCase() === String(name).toLowerCase());

function Stepper({ value, onChange, label, suffix }) {
  const step = (by) => onChange(Math.max(0, (Number(value) || 0) + by));
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label={`Lower ${label}`} onClick={() => step(-1)}
        className="h-11 w-11 shrink-0 rounded-xl bg-slate-100 text-xl font-bold">−</button>
      <input type="number" min="0" step="any" inputMode="decimal" aria-label={label} value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-20 rounded-xl border border-slate-300 text-center text-lg font-extrabold" />
      <button type="button" aria-label={`Raise ${label}`} onClick={() => step(1)}
        className="h-11 w-11 shrink-0 rounded-xl bg-slate-100 text-xl font-bold">+</button>
      {suffix && <span className="ml-1 text-sm text-slate-500">{suffix}</span>}
    </div>
  );
}

function Photo({ url, fallback, busy, disabled, onPick, onRemove }) {
  const shown = url || fallback;
  return (
    <div className="relative h-24 w-24 shrink-0">
      <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-500">
        {busy ? "Uploading…" : shown
          ? <img src={shown} alt="" className={`h-full w-full object-cover ${url ? "" : "opacity-50"}`} />
          : <><i className="fa-solid fa-camera mb-1 text-lg" />Add photo</>}
        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={disabled}
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onPick(file); }} />
      </label>
      {url && (
        <button type="button" aria-label="Remove photo" onClick={onRemove}
          className="absolute -right-2 -top-2 h-7 w-7 rounded-full bg-brand-dark text-white">
          <i className="fa-solid fa-xmark text-xs" />
        </button>
      )}
    </div>
  );
}

export default function FoodFormModal({ item, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: item.name || "", unit: item.unit || "kg", reorderLevel: item.reorderLevel ?? "",
    imageUrl: item.imageUrl || "", imagePublicId: item.imagePublicId || "",
  });
  const [packs, setPacks] = useState(() => (item.packs || []).map((p) => ({
    ...newPack(p.name, p.size, !isPreset(p.name)),
    price: p.price || "", imageUrl: p.imageUrl || "", imagePublicId: p.imagePublicId || "",
  })));
  const [openingStock, setOpeningStock] = useState(""); // new foods only
  const [open, setOpen] = useState(null); // pack showing price and photo
  const [otherUnit, setOtherUnit] = useState(() => !UNITS.includes(item.unit || "kg"));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(null); // "food" or a pack key
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setPack = (key, patch) => setPacks((ls) => ls.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const unit = form.unit.trim() || "units";

  const addPack = (name, size, custom) => {
    const pack = newPack(name, size, custom);
    setPacks((ls) => [...ls, pack]);
    setOpen(custom ? pack.key : null);
  };

  // target is "food" or a pack key, so removing a pack mid-upload can't misplace the photo
  const upload = async (target, file) => {
    if (file.size > 5 * 1024 * 1024) return toast.error("Max file size is 5MB");
    try {
      setUploading(target);
      const small = await imageCompression(file, { maxSizeMB: 1, maxWidthOrHeight: 1600, useWebWorker: true });
      const data = new FormData();
      data.append("image", small, file.name);
      const res = await API.post("/kitchen/items/upload-image", data, { timeout: 30000 });
      const patch = { imageUrl: res.data.url, imagePublicId: res.data.publicId };
      if (target === "food") setForm((f) => ({ ...f, ...patch }));
      else setPack(target, patch);
    } catch (err) {
      oops(err);
    } finally {
      setUploading(null);
    }
  };

  const send = async (body) => {
    setBusy(true);
    try {
      await (item._id ? API.patch(`/kitchen/items/${item._id}`, body) : API.post("/kitchen/items", body));
      toast.success("Saved");
      onSaved();
      onClose();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  const save = (e) => {
    e.preventDefault();
    if (!form.unit.trim()) return toast.error("Choose the unit");
    const names = new Set();
    for (const p of packs) {
      const name = p.name.trim();
      if (!name) return toast.error("Name your custom pack");
      if (!(Number(p.size) > 0)) return toast.error(`${name}: set how many ${unit} are inside`);
      if (names.has(name.toLowerCase())) return toast.error(`${name} is added twice`);
      names.add(name.toLowerCase());
    }
    if (Number(openingStock) < 0) return toast.error("Stock can't be negative");
    send({
      ...form,
      packs: packs.map(({ key, custom, ...p }) => p),
      ...(!item._id && { openingStock: Number(openingStock) || 0 }),
    });
  };

  const noPhoto = { imageUrl: "", imagePublicId: "" };
  const disabled = busy || !!uploading;

  return (
    <Modal title={item._id ? item.name : "Add food"} onClose={onClose}>
      <form className="space-y-6" onSubmit={save}>
        <div className="flex gap-3">
          <Photo url={form.imageUrl} busy={uploading === "food"} disabled={disabled}
            onPick={(f) => upload("food", f)} onRemove={() => setForm((f) => ({ ...f, ...noPhoto }))} />
          <label className="min-w-0 flex-1 text-xs font-semibold text-slate-600">Food name
            <input className={`${inp} mt-1 !py-3 !text-lg font-bold`} required maxLength={80} value={form.name}
              onChange={(e) => set("name", e.target.value)} placeholder="Maize flour" />
          </label>
        </div>

        <section className="space-y-2">
          <h4 className="text-sm font-bold">Issued in</h4>
          <div className="flex flex-wrap gap-2">
            {UNITS.map((u) => (
              <button type="button" key={u} aria-pressed={!otherUnit && form.unit === u}
                className={chip(!otherUnit && form.unit === u)}
                onClick={() => { setOtherUnit(false); set("unit", u); }}>{u}</button>
            ))}
            <button type="button" aria-pressed={otherUnit} className={chip(otherUnit)}
              onClick={() => { setOtherUnit(true); set("unit", ""); }}>Other</button>
          </div>
          {otherUnit && (
            <input className={inp} maxLength={20} placeholder="Unit name" aria-label="Unit name" value={form.unit}
              onChange={(e) => set("unit", e.target.value)} />
          )}
        </section>

        {!item._id && (
          <section className="space-y-2">
            <h4 className="text-sm font-bold">Already in store (optional)</h4>
            <p className="text-xs text-slate-500">Only food on the shelf now. New deliveries go under Receive delivery.</p>
            <Stepper label="amount already in store" suffix={unit} value={openingStock} onChange={setOpeningStock} />
          </section>
        )}

        <section className="space-y-2">
          <h4 className="text-sm font-bold">Warn me when stock reaches</h4>
          <Stepper label="warning level" suffix={unit} value={form.reorderLevel} onChange={(v) => set("reorderLevel", v)} />
        </section>

        <section className="space-y-3 border-t border-slate-200 pt-4">
          <div>
            <h4 className="text-sm font-bold">Packs (optional)</h4>
            <p className="text-xs text-slate-500">Tap how this food arrives, then set how much is inside.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map(([name, size]) => {
              const added = packs.find((p) => p.name.trim().toLowerCase() === name.toLowerCase());
              return (
                <button type="button" key={name} aria-pressed={!!added} className={chip(!!added)}
                  onClick={() => (added ? setOpen(added.key) : addPack(name, size, false))}>
                  {added ? "✓ " : "+ "}{name}
                </button>
              );
            })}
            <button type="button" className={`${chip(false)} border-dashed`} onClick={() => addPack("", 1, true)}>+ Custom</button>
          </div>

          {packs.map((p) => (
            <div key={p.key} className="rounded-2xl border border-slate-200 bg-white p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button type="button" aria-expanded={open === p.key} className="min-h-[44px] text-left"
                  onClick={() => setOpen(open === p.key ? null : p.key)}>
                  <span className="block font-extrabold">
                    {p.name || "Custom pack"} <i className={`fa-solid fa-chevron-${open === p.key ? "up" : "down"} text-xs text-slate-400`} />
                  </span>
                  <span className="block text-xs text-slate-500">
                    {Number(p.price) > 0 ? `KES ${Number(p.price).toLocaleString()}` : "Price and photo"}
                  </span>
                </button>
                <Stepper label={`${p.name || "pack"} size`} suffix={unit} value={p.size} onChange={(v) => setPack(p.key, { size: v })} />
              </div>

              {open === p.key && (
                <div className="mt-3 flex gap-3 border-t border-slate-100 pt-3">
                  <Photo url={p.imageUrl} fallback={form.imageUrl} busy={uploading === p.key} disabled={disabled}
                    onPick={(f) => upload(p.key, f)} onRemove={() => setPack(p.key, noPhoto)} />
                  <div className="min-w-0 flex-1 space-y-2">
                    {p.custom && (
                      <input className={inp} maxLength={30} placeholder="Pack name" aria-label="Pack name" value={p.name}
                        onChange={(e) => setPack(p.key, { name: e.target.value })} />
                    )}
                    <label className="block text-xs font-semibold text-slate-600">Usual price (KES)
                      <input className={inp} type="number" min="0" step="any" value={p.price}
                        onChange={(e) => setPack(p.key, { price: e.target.value })} />
                    </label>
                    <button type="button" className={`${btn} text-red-600`}
                      onClick={() => setPacks((ls) => ls.filter((x) => x.key !== p.key))}>Remove pack</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </section>

        <button className="min-h-[52px] w-full rounded-xl bg-brand-orange text-base font-bold text-white disabled:opacity-60" disabled={disabled}>
          {busy ? "Saving…" : "Save food"}
        </button>
        {item._id && (
          <button type="button" className={`${btn} w-full`} disabled={disabled} onClick={() => send({ isActive: !item.isActive })}>
            {item.isActive ? "Remove from store list" : "Restore"}
          </button>
        )}
      </form>
    </Modal>
  );
}
