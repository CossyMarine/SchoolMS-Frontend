import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";
import { useAuth } from "../../hooks/useAuth";
import { card, Empty } from "../Gate/GateUI";
import { useDesk, GateVisitorActions, errorText } from "./DeskProvider";

const nice = (d) => new Date(`${d}T00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export default function Today({ openRecords, openStudio }) {
  const { user } = useAuth();
  const { waiting, stamp } = useDesk();
  const [data, setData] = useState(null);

  useEffect(() => {
    API.get("/secretary/dashboard").then((r) => setData(r.data)).catch((e) => toast.error(errorText(e)));
  }, [stamp]);

  const stats = data && [
    ["Enquiries pending", data.stats.enquiries, () => openRecords("enquiry")],
    ["Visitors inside", data.stats.inside, () => openRecords("visitor")],
    ["Letters to prepare", data.stats.drafts, openStudio],
    ["Messages to deliver", data.stats.messages, () => openRecords("message")],
  ];
  const lists = [
    ["Appointments", data?.appointments, "appointment"],
    ["Meetings", data?.meetings, "meeting"],
    ["Tasks and follow-ups", data?.tasks, "task"],
  ];
  const quick = "rounded-full bg-white text-brand-dark text-sm font-bold px-4 py-2";

  return (
    <div className="space-y-4">
      <header className="rounded-3xl bg-brand-dark text-white p-5">
        <p className="text-sm opacity-70">{new Date().toLocaleDateString(undefined, { dateStyle: "full" })}</p>
        <h2 className="text-2xl font-black">Welcome, {user?.fullName?.split(" ")[0]}</h2>
        <div className="flex flex-wrap gap-2 mt-3">
          {[["visitor", "Register visitor"], ["meeting", "Schedule meeting"], ["enquiry", "New enquiry"]].map(([k, t]) => (
            <button key={k} onClick={() => openRecords(k, true)} className={quick}>{t}</button>
          ))}
          <button onClick={openStudio} className="rounded-full bg-brand-orange hover:bg-brand-orange-hover text-sm font-bold px-4 py-2">
            Create document
          </button>
        </div>
      </header>

      {waiting.length > 0 && (
        <section className={`${card} space-y-4 ring-brand-orange`}>
          <h3 className="font-black">From the gate ({waiting.length})</h3>
          {waiting.map((v) => <GateVisitorActions key={v.id} v={v} />)}
        </section>
      )}

      {!data ? <Empty>Loading…</Empty> : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {stats.map(([label, n, go]) => (
              <button key={label} onClick={go} className={`${card} text-left`}>
                <b className="block text-3xl">{n}</b><small>{label}</small>
              </button>
            ))}
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            {lists.map(([title, rows, k]) => (
              <section key={k} className={`${card} space-y-2`}>
                <h3 className="font-black">{title}</h3>
                {rows.length === 0 && <Empty>Nothing coming up.</Empty>}
                {rows.map((r) => (
                  <button key={r._id} onClick={() => openRecords(k)} className="w-full text-left text-sm flex justify-between gap-3">
                    <span className="truncate">{r.name}</span>
                    <b className="shrink-0 text-brand-orange-hover">{nice(r.date)} {r.time}</b>
                  </button>
                ))}
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
