import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { alt, btn, card, chip, inp, Chips, Field } from "../Gate/GateUI";
import Sheet from "../Secretary/Sheet";
import { errorText } from "../Secretary/DeskProvider";
import { esc, head, foot, printDoc, wordDoc, emailDoc } from "./output";

const TOOLS = [
  ["bold", "B"], ["italic", "I"], ["underline", "U"], ["justifyLeft", "Left"], ["justifyCenter", "Centre"],
  ["justifyRight", "Right"], ["justifyFull", "Justify"], ["formatBlock", "Heading", "h2"], ["formatBlock", "Text", "p"],
  ["insertUnorderedList", "• List"], ["insertOrderedList", "1. List"], ["fontSize", "Small", 2], ["fontSize", "Medium", 3],
  ["fontSize", "Large", 5], ["fontName", "Georgia", "Georgia"], ["fontName", "Arial", "Arial"],
  ["fontName", "Times", "Times New Roman"], ["insertHTML", "Page break", '<div class="pb"></div><p><br></p>'], ["undo", "Undo"],
];

const shrink = (file) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const s = Math.min(1, 700 / img.width);
    const c = document.createElement("canvas");
    c.width = img.width * s; c.height = img.height * s;
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src);
    resolve(c.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.85));
  };
  img.onerror = reject;
  img.src = URL.createObjectURL(file);
});

export default function Editor({ area, initial, school, profile, onBack, onOpen }) {
  const [doc, setDoc] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [saving, setSaving] = useState("Saved");
  const [sheet, setSheet] = useState(null);
  const el = useRef(null), range = useRef(null), picked = useRef(null), timer = useRef(null);
  const rev = useRef(initial.__v), queue = useRef(Promise.resolve());
  const base = `/studio/${area}/documents/${initial._id}`;
  const draft = doc.status === "Draft";

  // saves run one at a time so the revision number stays in step
  const push = (body) => {
    const job = queue.current.then(async () => {
      setSaving("Saving…");
      const { data } = await API.patch(base, { ...body, rev: rev.current });
      rev.current = data.document.__v;
      setDoc(data.document);
      setSaving("Saved");
    });
    queue.current = job.catch((e) => { setSaving("Not saved"); toast.error(errorText(e)); });
    return job;
  };
  const flush = (extra) => {
    clearTimeout(timer.current); timer.current = null;
    return draft ? push({ html: el.current.innerHTML, ...extra }) : Promise.resolve();
  };
  const changed = () => {
    setSaving("Editing…");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush().catch(() => {}), 1500);
  };
  const show = (d) => { rev.current = d.__v; el.current.innerHTML = d.html; setDoc(d); setSheet(null); };

  useEffect(() => {
    const node = el.current;
    node.innerHTML = initial.html;
    const track = () => {
      const s = window.getSelection();
      if (s.rangeCount && node.contains(s.anchorNode)) range.current = s.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", track);
    return () => {
      document.removeEventListener("selectionchange", track);
      if (timer.current) { clearTimeout(timer.current); push({ html: node.innerHTML }).catch(() => {}); }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const insert = (cmd, arg) => {
    el.current.focus();
    if (range.current) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(range.current); }
    document.execCommand(cmd, false, arg);
    changed();
  };
  const image = (what) => {
    const i = picked.current;
    if (!i?.isConnected) return toast.info("Tap an image first");
    if (what === "Smaller" || what === "Bigger") i.style.width = `${Math.max(40, i.width + (what === "Bigger" ? 40 : -40))}px`;
    if (what === "Wrap left" || what === "Wrap right") Object.assign(i.style, { float: what.split(" ")[1], margin: "6px" });
    if (what === "Centre") Object.assign(i.style, { float: "none", display: "block", margin: "8px auto" });
    if (what === "Delete") i.remove();
    changed();
  };
  const act = async (fn) => {
    try { await fn(); } catch (e) { toast.error(errorText(e)); }
  };
  const move = (status, reason) => act(async () => {
    await flush();
    const { data } = await API.post(`${base}/status`, { status, reason });
    show(data.document);
    toast.success(`Now ${status}`);
  });
  const output = (action) => act(async () => {
    await flush();
    const d = { ...doc, html: el.current.innerHTML };
    ({ print: printDoc, word: wordDoc, email: emailDoc })[action](d, school, profile);
    API.post(`${base}/log`, { action }).catch(() => {});
  });
  const duplicate = () => act(async () => {
    await flush();
    const html = doc.refNo ? el.current.innerHTML.replaceAll(doc.refNo, "{{ref}}") : el.current.innerHTML;
    const { data } = await API.post(`/studio/${area}/documents`, { title: `${doc.title} (copy)`, category: doc.category, html });
    onOpen(data.document);
  });
  const history = () => act(async () => {
    const { data } = await API.get(`/studio/${area}/history`, { params: { title: doc.title } });
    setSheet({ type: "history", entries: data.entries });
  });
  const search = (type, q) => act(async () => {
    setSheet({ type, q, people: sheet?.people || [] });
    const { data } = await API.get(`/studio/${area}/people`, { params: { type, q } });
    setSheet((s) => (s?.type === type && s.q === q ? { ...s, people: data.people } : s));
  });
  const fill = (p) => {
    const map = sheet.type === "staff" ? { staff: p.name }
      : { learner: p.name, adm: p.adm, class: p.className, guardian: p.guardian || "Parent or Guardian" };
    let html = el.current.innerHTML;
    for (const k in map) html = html.replaceAll(`{{${k}}}`, esc(map[k]));
    el.current.innerHTML = html;
    setSheet(null);
    changed();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button className={alt} onClick={onBack}>← Documents</button>
        <small className="text-slate-500">{draft ? saving : doc.refNo}</small>
        <span className={`${chip} bg-brand-orange text-white border-brand-orange`}>{doc.status}</span>
      </div>
      <input className={`${inp} font-bold`} aria-label="Document title" value={title} disabled={!draft}
        onChange={(e) => setTitle(e.target.value)} onBlur={() => title !== doc.title && push({ title }).catch(() => {})} />
      <div className="flex flex-wrap gap-2">
        {draft && <button className={btn} onClick={() => move("Final")}>Finalise</button>}
        {!draft && <button className={btn} onClick={() => setSheet({ type: "reopen" })}>Reopen</button>}
        {doc.status !== "Archived" && <button className={alt} onClick={() => move("Archived")}>Archive</button>}
        <button className={alt} onClick={() => output("print")}>Print / PDF</button>
        {!draft && <button className={alt} onClick={() => output("word")}>Word</button>}
        {!draft && <button className={alt} onClick={() => output("email")}>Email</button>}
        <button className={alt} onClick={duplicate}>Duplicate</button>
        <button className={alt} onClick={() => setSheet({ type: "template", name: doc.title, category: doc.category || "Office" })}>Save as template</button>
        <button className={alt} onClick={history}>History</button>
      </div>

      {draft && (
        <>
          <div className={`${card} !p-2 sticky top-14 z-10 flex gap-2 overflow-x-auto`} onMouseDown={(e) => e.target.closest("button") && e.preventDefault()}>
            {TOOLS.map(([cmd, label, arg]) => (
              <button key={label} className={`${chip} bg-white border-slate-300`} onClick={() => insert(cmd, arg)}>{label}</button>
            ))}
            <input type="color" aria-label="Text colour" className="h-9 w-10 shrink-0" onChange={(e) => insert("foreColor", e.target.value)} />
            <button className={`${chip} bg-white border-slate-300`} onClick={() => setSheet({ type: "table", rows: 3, cols: 3 })}>Table</button>
            <label className={`${chip} bg-white border-slate-300 cursor-pointer`}>
              Image
              <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                const file = e.target.files[0]; e.target.value = "";
                if (file) shrink(file).then((src) => insert("insertHTML", `<img src="${src}" style="width:160px">`))
                  .catch(() => toast.error("That image could not be read"));
              }} />
            </label>
            {["Smaller", "Bigger", "Wrap left", "Wrap right", "Centre", "Delete"].map((w) => (
              <button key={w} className={`${chip} bg-white border-slate-300`} onClick={() => image(w)}>{w} image</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={alt} onClick={() => search("student", "")}>Fill learner</button>
            <button className={alt} onClick={() => search("staff", "")}>Fill staff name</button>
            <button className={alt} onClick={() => act(async () => { await flush({ saveVersion: true }); toast.success("Version saved"); })}>Save version</button>
          </div>
          <div className={`${card} space-y-2`}>
            {[["paper", ["A4", "Letter", "A5"]], ["orient", ["Portrait", "Landscape"]], ["margin", ["Narrow", "Normal", "Wide"]]].map(([k, list]) => (
              <Chips key={k} wrap list={list} value={doc[k]} onChange={(v) => push({ [k]: v }).catch(() => {})} />
            ))}
          </div>
        </>
      )}

      <div className={`studio-paper bg-white shadow-lg p-4 sm:p-8 mx-auto ${doc.orient === "Landscape" ? "max-w-5xl" : "max-w-2xl"}`}>
        <div dangerouslySetInnerHTML={{ __html: head(school) }} />
        <div ref={el} className="outline-none min-h-[300px]" contentEditable={draft} suppressContentEditableWarning
          onInput={changed}
          onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }}
          onClick={(e) => {
            picked.current?.classList.remove("picked");
            picked.current = e.target.tagName === "IMG" && draft ? e.target : null;
            picked.current?.classList.add("picked");
          }} />
        <div dangerouslySetInnerHTML={{ __html: foot(profile) }} />
      </div>

      {sheet?.type === "reopen" && (
        <Sheet title="Why reopen it?" onClose={() => setSheet(null)}>
          <Chips wrap list={["Correction needed", "Details changed", "Finalised by mistake"]} onChange={(r) => move("Draft", r)} />
        </Sheet>
      )}
      {sheet?.type === "table" && (
        <Sheet title="Insert table" onClose={() => setSheet(null)}>
          <Field label="Rows" type="number" min="1" max="30" value={sheet.rows} onChange={(rows) => setSheet({ ...sheet, rows })} />
          <Field label="Columns" type="number" min="1" max="8" value={sheet.cols} onChange={(cols) => setSheet({ ...sheet, cols })} />
          <button className={`${btn} w-full`} onClick={() => {
            const r = Math.min(30, +sheet.rows), c = Math.min(8, +sheet.cols);
            if (!(r > 0 && c > 0)) return toast.error("Enter rows and columns");
            setSheet(null);
            insert("insertHTML", `<table>${`<tr>${"<td><br></td>".repeat(c)}</tr>`.repeat(r)}</table><p><br></p>`);
          }}>Insert</button>
        </Sheet>
      )}
      {sheet?.type === "template" && (
        <Sheet title="Save as template" onClose={() => setSheet(null)}>
          <Field label="Name" value={sheet.name} onChange={(name) => setSheet({ ...sheet, name })} />
          <Field label="Category" value={sheet.category} onChange={(category) => setSheet({ ...sheet, category })} />
          <button className={`${btn} w-full`} onClick={() => act(async () => {
            const html = doc.refNo ? el.current.innerHTML.replaceAll(doc.refNo, "{{ref}}") : el.current.innerHTML;
            await API.post(`/studio/${area}/templates`, { name: sheet.name, category: sheet.category, html });
            setSheet(null); toast.success("Template saved");
          })}>Save</button>
        </Sheet>
      )}
      {(sheet?.type === "student" || sheet?.type === "staff") && (
        <Sheet title={sheet.type === "staff" ? "Choose staff" : "Choose learner"} onClose={() => setSheet(null)}>
          <input className={inp} type="search" placeholder="Search" value={sheet.q} onChange={(e) => search(sheet.type, e.target.value)} />
          {sheet.people.map((p) => (
            <button key={p.id} className={`${card} !p-3 w-full text-left text-sm`} onClick={() => fill(p)}>
              <b>{p.name}</b><small className="block text-slate-500">{p.adm ? `${p.adm} · ${p.className}` : p.role}</small>
            </button>
          ))}
        </Sheet>
      )}
      {sheet?.type === "history" && (
        <Sheet title="History" onClose={() => setSheet(null)}>
          {doc.versions.map((v, i) => (
            <p key={v.at} className="flex justify-between gap-2 text-sm">
              <span>Version {i + 1} · {new Date(v.at).toLocaleString()} · {v.byName}</span>
              {draft && <button className={alt} onClick={() => act(async () => {
                await flush();
                const { data } = await API.post(`${base}/restore`, { version: i });
                show(data.document);
              })}>Restore</button>}
            </p>
          )).reverse()}
          <h3 className="font-black">Activity</h3>
          {sheet.entries.map((x) => (
            <p key={x.id} className="text-sm">{new Date(x.at).toLocaleString()} · {x.by} · {x.action}{x.why ? ` (${x.why})` : ""}</p>
          ))}
        </Sheet>
      )}
    </div>
  );
}
