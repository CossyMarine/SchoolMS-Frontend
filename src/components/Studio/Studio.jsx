import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { alt, btn, card, inp, Chips, Empty, Field } from "../Gate/GateUI";
import Sheet from "../Secretary/Sheet";
import { errorText } from "../Secretary/DeskProvider";
import Editor from "./Editor";
import { builtIns } from "./templates";
import { esc, PAPER_CSS } from "./output";

export default function Studio({ area }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const [status, setStatus] = useState("All");
  const [category, setCategory] = useState("All");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState(null);
  const [letterhead, setLetterhead] = useState(null);
  const base = `/studio/${area}`;

  const load = useCallback(() =>
    API.get(base, { params: { q, page, status: status === "All" ? undefined : status } })
      .then((r) => setData(r.data)).catch((e) => toast.error(errorText(e))),
  [base, q, page, status]);

  useEffect(() => {
    if (open) return;
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load, open]);

  const act = async (fn) => { try { await fn(); } catch (e) { toast.error(errorText(e)); } };
  const create = (t) => act(async () => {
    const html = (t?.html || "<p><br></p>")
      .replaceAll("{{school}}", esc(data.school?.name))
      .replaceAll("{{date}}", new Date().toLocaleDateString(undefined, { dateStyle: "long" }));
    const r = await API.post(`${base}/documents`, { title: t?.name, category: t?.category || "Office", html });
    setPreview(null);
    setOpen(r.data.document);
  });
  const view = (id) => act(async () => setOpen((await API.get(`${base}/documents/${id}`)).data.document));

  if (!data) return <Empty>Loading…</Empty>;

  const templates = [...builtIns(area, esc(data.profile?.signatoryTitle || "Principal")), ...data.templates];
  const categories = ["All", ...new Set(templates.map((t) => t.category))];

  return (
    <>
      <style>{PAPER_CSS}</style>
      {open ? (
        <Editor key={open._id} area={area} initial={open} school={data.school} profile={data.profile}
          onBack={() => setOpen(null)} onOpen={setOpen} />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button className={btn} onClick={() => create()}>Blank document</button>
            {(user?.role === "admin" || area === "desk") && (
              <button className={alt} onClick={() => setLetterhead({ ...data.profile })}>Letterhead</button>
            )}
          </div>

          <section className={`${card} space-y-2`}>
            <h3 className="font-black">Template library</h3>
            <Chips list={categories} value={category} onChange={setCategory} />
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {templates.filter((t) => category === "All" || t.category === category).map((t) => (
                <button key={t._id || t.name} onClick={() => setPreview(t)} className="rounded-2xl border border-slate-200 p-3 text-left text-sm">
                  <b>{t.name}</b><small className="block text-slate-500">{t.category}{t.builtIn ? "" : " · Saved"}</small>
                </button>
              ))}
            </div>
          </section>

          <section className={`${card} space-y-2`}>
            <h3 className="font-black">Documents</h3>
            <input className={inp} type="search" placeholder="Search title or reference" value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }} />
            <Chips list={["All", "Draft", "Final", "Archived"]} value={status} onChange={(s) => { setStatus(s); setPage(1); }} />
            {data.documents.length === 0 && <Empty>No documents yet.</Empty>}
            {data.documents.map((d) => (
              <button key={d._id} onClick={() => view(d._id)} className="w-full flex justify-between gap-3 text-left text-sm border-t border-slate-100 py-2">
                <span><b>{d.title}</b><small className="block text-slate-500">{[d.refNo, d.byName, new Date(d.updatedAt).toLocaleDateString()].filter(Boolean).join(" · ")}</small></span>
                <small className="font-bold text-brand-orange-hover">{d.status}</small>
              </button>
            ))}
            {data.total > 30 && (
              <div className="flex justify-center gap-3">
                <button className={alt} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
                <button className={alt} disabled={page * 30 >= data.total} onClick={() => setPage(page + 1)}>Next</button>
              </div>
            )}
          </section>
        </div>
      )}

      {preview && (
        <Sheet title={preview.name} onClose={() => setPreview(null)}>
          <div className="studio-paper bg-white p-4 shadow" dangerouslySetInnerHTML={{ __html: preview.html }} />
          <button className={`${btn} w-full`} onClick={() => create(preview)}>Use this template</button>
          {!preview.builtIn && (
            <button className={alt} onClick={() => act(async () => {
              await API.delete(`${base}/templates/${preview._id}`);
              setPreview(null); load();
            })}>Delete template</button>
          )}
        </Sheet>
      )}
      {letterhead && (
        <Sheet title="Letterhead" onClose={() => setLetterhead(null)}>
          <p className="text-sm text-slate-500">School name, logo, motto and contacts come from admin settings.</p>
          {[["signatory", "Signatory name"], ["signatoryTitle", "Signatory title"], ["footer", "Footer text"]].map(([k, label]) => (
            <Field key={k} label={label} value={letterhead[k] || ""} onChange={(v) => setLetterhead((x) => ({ ...x, [k]: v }))} />
          ))}
          <button className={`${btn} w-full`} onClick={() => act(async () => {
            await API.patch(`${base}/profile`, letterhead);
            setLetterhead(null); load();
          })}>Save letterhead</button>
        </Sheet>
      )}
    </>
  );
}
