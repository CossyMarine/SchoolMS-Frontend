import { useState } from "react";
import { toast } from "react-toastify";
import imageCompression from "browser-image-compression";
import API from "../../api/axios";
import { Modal, inp, btn, kes, oops } from "../library/kit";
import { chip, big, Stepper } from "./parts";

const SPORTS = ["Football", "Netball", "Volleyball", "Basketball", "Athletics", "Handball", "Rugby", "General"];
const UNITS = ["piece", "pair", "set"];
const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3", "4", "5"];
const PACKS = [["Box", 6], ["Bag", 10], ["Pack", 5], ["Carton", 24], ["Dozen", 12]];
const key = () => Math.random().toString(36).slice(2);

export default function ItemFormModal({ item, items, onClose, onSaved, onExisting }) {
  const [f, setF] = useState({
    name: item?.name || "", size: item?.size || "", category: item?.category || "General",
    unit: item?.unit || "piece", lowLevel: item?.lowLevel || 0, fineAmount: item?.fineAmount || "",
    replacementQty: item?.replacementQty || 0, imageUrl: item?.imageUrl || "", imagePublicId: item?.imagePublicId || "",
  });
  const [sizes, setSizes] = useState([]); // [{ size, qty }]
  const [qty, setQty] = useState(0);      // used when the item has no sizes
  const [custom, setCustom] = useState("");
  const [packs, setPacks] = useState(() => (item?.packs || []).map((p) => ({ ...p, key: key() })));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (k, v) => setF((old) => ({ ...old, [k]: v }));

  const typed = f.name.trim().toLowerCase();
  const matches = !item && typed.length > 1
    ? items.filter((i) => i.name.toLowerCase().replace(/\s/g, "").includes(typed.replace(/\s/g, ""))).slice(0, 4)
    : [];

  const toggleSize = (size) => setSizes((ls) =>
    ls.some((x) => x.size === size) ? ls.filter((x) => x.size !== size) : [...ls, { size, qty: 0 }]);
  const addCustom = () => {
    const size = custom.trim();
    if (size && !sizes.some((x) => x.size === size)) toggleSize(size);
    setCustom("");
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error("Max file size is 5MB");
    try {
      setUploading(true);
      const small = await imageCompression(file, { maxSizeMB: 1, maxWidthOrHeight: 1600, useWebWorker: true });
      const data = new FormData();
      data.append("image", small, file.name);
      const res = await API.post("/sports/items/upload-image", data, { timeout: 30000 });
      setF((old) => ({ ...old, imageUrl: res.data.url, imagePublicId: res.data.publicId }));
    } catch (err) {
      oops(err);
    } finally {
      setUploading(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (packs.some((p) => !p.name.trim() || !(Number(p.size) > 1)))
      return toast.error("Each pack needs a name and at least 2 inside");
    const body = { ...f, packs: packs.map(({ name, size }) => ({ name, size })) };
    setBusy(true);
    try {
      if (item) await API.patch(`/sports/items/${item._id}`, body);
      else await API.post("/sports/items", { ...body, sizes: sizes.length ? sizes : [{ size: "", qty }] });
      toast.success("Saved");
      onSaved();
      onClose();
    } catch (err) {
      oops(err);
    } finally {
      setBusy(false);
    }
  };

  const chips = (list, value, field) => (
    <div className="flex flex-wrap gap-2">
      {[...new Set([...list, value])].filter(Boolean).map((x) => (
        <button type="button" key={x} aria-pressed={value === x} className={chip(value === x)}
          onClick={() => set(field, x)}>{x}</button>
      ))}
    </div>
  );

  return (
    <Modal title={item ? `${item.name} ${item.size || ""}` : "New item"} onClose={onClose}>
      <form onSubmit={save} className="space-y-5">
        <div className="flex gap-3">
          <label className="flex h-24 w-24 shrink-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 text-xs font-semibold text-slate-500">
            {uploading ? "Uploading…" : f.imageUrl
              ? <img src={f.imageUrl} alt="" className="h-full w-full object-cover" />
              : <><i className="fa-solid fa-camera mb-1 text-lg" />Add photo</>}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploading} onChange={upload} />
          </label>
          <label className="min-w-0 flex-1 text-xs font-semibold text-slate-600">Item name
            <input className={`${inp} mt-1 !py-3 !text-lg font-bold`} required maxLength={80} value={f.name}
              onChange={(e) => set("name", e.target.value)} placeholder="Football" />
          </label>
        </div>

        {matches.length > 0 && (
          <div className="rounded-xl bg-amber-50 p-3">
            <p className="text-xs font-bold text-amber-800">Already in the store? Tap to add stock instead.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {matches.map((m) => (
                <button type="button" key={m._id} className={chip(false)} onClick={() => onExisting(m)}>{m.name} {m.size}</button>
              ))}
            </div>
          </div>
        )}

        <section className="space-y-2"><h4 className="text-sm font-bold">Sport</h4>{chips(SPORTS, f.category, "category")}</section>
        <section className="space-y-2"><h4 className="text-sm font-bold">Counted in</h4>{chips(UNITS, f.unit, "unit")}</section>

        {item ? (
          <label className="block text-sm font-bold">Size (optional)
            <input className={inp} maxLength={20} value={f.size} onChange={(e) => set("size", e.target.value)} />
          </label>
        ) : (
          <section className="space-y-2">
            <h4 className="text-sm font-bold">Sizes (optional)</h4>
            <div className="flex flex-wrap gap-2">
              {SIZES.map((s) => (
                <button type="button" key={s} className={chip(sizes.some((x) => x.size === s))} onClick={() => toggleSize(s)}>{s}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <input className={inp} maxLength={20} placeholder="Other size" value={custom} onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} />
              <button type="button" className={btn} onClick={addCustom}>Add</button>
            </div>
            <p className="text-xs text-slate-500">How many are already in the store?</p>
            {sizes.length ? sizes.map((row) => (
              <div key={row.size} className="flex items-center justify-between">
                <b>{row.size}</b>
                <Stepper label={`size ${row.size} quantity`} value={row.qty}
                  onChange={(v) => setSizes((ls) => ls.map((x) => (x.size === row.size ? { ...x, qty: v } : x)))} />
              </div>
            )) : <Stepper label="quantity in store" value={qty} onChange={setQty} />}
          </section>
        )}

        <section className="space-y-2">
          <h4 className="text-sm font-bold">Warn me when the store has</h4>
          <Stepper label="low stock level" value={f.lowLevel} onChange={(v) => set("lowLevel", v)} />
        </section>

        <section className="space-y-2">
          <h4 className="text-sm font-bold">Packs (optional)</h4>
          <div className="flex flex-wrap gap-2">
            {PACKS.map(([name, size]) => !packs.some((p) => p.name === name) && (
              <button type="button" key={name} className={chip(false)}
                onClick={() => setPacks((ls) => [...ls, { key: key(), name, size }])}>+ {name}</button>
            ))}
          </div>
          {packs.map((p) => (
            <div key={p.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-2">
              <b>{p.name}</b>
              <Stepper label={`${p.name} size`} value={p.size}
                onChange={(v) => setPacks((ls) => ls.map((x) => (x.key === p.key ? { ...x, size: v } : x)))} />
              <button type="button" className={`${btn} text-red-600`}
                onClick={() => setPacks((ls) => ls.filter((x) => x.key !== p.key))}>Remove</button>
            </div>
          ))}
        </section>

        <section className="space-y-2 border-t border-slate-200 pt-4">
          <label className="block text-sm font-bold">Fine per lost or damaged {f.unit} (KES)
            <input className={inp} type="number" min="0" step="any" value={f.fineAmount} onChange={(e) => set("fineAmount", e.target.value)} />
          </label>
          {item?.lastCost > 0 && (
            <button type="button" className={btn} onClick={() => set("fineAmount", item.lastCost)}>
              Use last cost, {kes(item.lastCost)}
            </button>
          )}
          <p className="text-sm font-bold">Or replace with how many? (0 means cash only)</p>
          <Stepper label="replacement quantity" value={f.replacementQty} onChange={(v) => set("replacementQty", v)} />
        </section>

        <button className={`${big} bg-brand-orange text-white`} disabled={busy || uploading}>{busy ? "Saving…" : "Save item"}</button>
      </form>
    </Modal>
  );
}
