import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import API from "../../api/axios";
import { alt, btn } from "./GateUI";

const Ctx = createContext(null);
export const useGate = () => useContext(Ctx);

export default function GateProvider({ children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null);
  const [typed, setTyped] = useState("");
  const [filter, setFilter] = useState("All");
  const [lastId, setLastId] = useState("");
  const timer = useRef();
  const busy = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await API.get("/gate/state");
      setData(res.data);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "No connection. Check the internet.");
    }
  }, []);

  // refresh so other devices' records show up
  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => { clearInterval(id); clearTimeout(timer.current); };
  }, [load]);

  const notify = (message, undo) => {
    setToast({ message, undo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 5000);
  };
  const close = () => setSheet(null);

  // runs one change at a time, then reloads
  const act = async (fn, done, undo) => {
    if (busy.current) return false;
    busy.current = true;
    try {
      const res = await fn();
      await load();
      setVersion((v) => v + 1);
      if (done) notify(done, undo && (() => undo(res)));
      return true;
    } catch (err) {
      notify(err.response?.data?.message || "Not saved. Check the internet.");
      return false;
    } finally {
      busy.current = false;
    }
  };

  const record = async (studentId, dir, extra = {}) => {
    const ok = await act(
      async () => {
        const res = await API.post("/gate/logs", { studentId, dir, ...extra });
        setLastId(res.data.log.id);
        return res;
      },
      "Recorded",
      (res) => act(() => API.post(`/gate/logs/${res.data.log.id}/undo`, { reason: "Tapped by mistake" }), "Record undone")
    );
    if (ok) { setTyped(""); close(); }
  };

  if (!data) {
    return (
      <div className="p-6 text-center text-sm text-slate-500 space-y-3">
        <p>{error || "Loading gate..."}</p>
        {error && <button className={btn} onClick={load}>Try again</button>}
      </div>
    );
  }

  return (
    <Ctx.Provider value={{
      data, version, act, record, notify, close, openSheet: setSheet,
      typed, setTyped, filter, setFilter, lastId, setLastId,
    }}>
      {error && <p className="mb-3 rounded-xl bg-rose-50 text-rose-700 text-sm p-3">{error}</p>}
      {children}
      {sheet && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end md:items-center justify-center">
          <div className="bg-white w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl md:rounded-3xl p-5 space-y-3">
            {sheet}
            <button className={`${alt} w-full`} onClick={close}>Cancel</button>
          </div>
        </div>
      )}
      {toast && (
        <div className="fixed z-[60] top-3 inset-x-4 mx-auto max-w-sm flex justify-between gap-3 rounded-2xl bg-slate-900 text-white text-sm p-3 shadow-xl">
          <span>{toast.message}</span>
          {toast.undo && (
            <button className="font-bold text-brand-orange" onClick={() => { setToast(null); toast.undo(); }}>Undo</button>
          )}
        </div>
      )}
    </Ctx.Provider>
  );
}
