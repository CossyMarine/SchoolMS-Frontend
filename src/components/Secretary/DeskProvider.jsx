import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import Sheet from "./Sheet";
import { alt, btn } from "../Gate/GateUI";

const Ctx = createContext(null);
export const useDesk = () => useContext(Ctx);
export const errorText = (e) => e.response?.data?.message || "Something went wrong. Try again.";
const clock = (d) => new Date(d).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

export function GateVisitorActions({ v }) {
  const { act, busy } = useDesk();
  return (
    <div className="space-y-2">
      <p className="text-sm">
        <b className="text-base">{v.name}</b> · Tag {v.tag}
        <span className="block text-slate-500">
          {v.phone} · visiting {v.studentName || v.host} · {clock(v.at)}
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} className={alt} onClick={() => act(v.id, "visitor")}>Visitors book</button>
        <button disabled={busy} className={alt} onClick={() => act(v.id, "appointment")}>Appointment</button>
        <button disabled={busy} className={alt} onClick={() => act(v.id, "enquiry")}>Enquiry</button>
        <button disabled={busy} className="px-3 py-2 text-sm font-semibold text-slate-500" onClick={() => act(v.id, "dismiss")}>Dismiss</button>
      </div>
    </div>
  );
}

export default function DeskProvider({ children }) {
  const [waiting, setWaiting] = useState([]);
  const [popup, setPopup] = useState([]);
  const [busy, setBusy] = useState(false);
  const [stamp, setStamp] = useState(0);

  const load = useCallback(() => {
    API.get("/secretary/gate-visitors").then((r) => setWaiting(r.data.visitors)).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const source = new EventSource(`${API.defaults.baseURL}/secretary/stream`, { withCredentials: true });
    source.onopen = load; // picks up anyone missed while disconnected
    source.addEventListener("visitor", (e) => {
      const v = JSON.parse(e.data);
      const add = (list) => [v, ...list.filter((x) => x.id !== v.id)];
      setWaiting(add);
      setPopup(add);
    });
    return () => source.close();
  }, [load]);

  const drop = (id) => {
    setWaiting((l) => l.filter((x) => x.id !== id));
    setPopup((l) => l.filter((x) => x.id !== id));
  };

  const act = async (id, action) => {
    setBusy(true);
    try {
      await API.patch(`/secretary/gate-visitors/${id}`, { action });
      drop(id);
      setStamp((n) => n + 1);
      toast.success(action === "dismiss" ? "Dismissed" : "Saved");
    } catch (e) {
      toast.error(errorText(e));
      if (e.response?.status === 409) drop(id);
    } finally {
      setBusy(false);
    }
  };

  const current = popup[popup.length - 1];

  return (
    <Ctx.Provider value={{ waiting, act, busy, stamp }}>
      {children}
      {current && (
        <Sheet title="Visitor at the gate" onClose={() => setPopup((l) => l.filter((x) => x.id !== current.id))}>
          <GateVisitorActions v={current} />
          <button className={`${btn} w-full`} onClick={() => setPopup([])}>Later</button>
        </Sheet>
      )}
    </Ctx.Provider>
  );
}
