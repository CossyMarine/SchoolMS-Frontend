import { useEffect, useState } from "react";
import API from "../../api/axios";
import { useGate } from "./GateProvider";
import { FlagForm, OutForm, VisitorForm } from "./GateForms";
import { MODES, hm, isIn, isOut, matchStudents } from "./gateUtils";
import { Chips, Empty, VisitorCard, btn, card, chip } from "./GateUI";

export default function GateScreen({ go }) {
  const { data, act, record, notify, openSheet, typed, setTyped, setFilter, lastId, setLastId } = useGate();
  const [flip, setFlip] = useState(false);
  const [chosen, setChosen] = useState("");

  const matches = matchStudents(data.students, typed);
  const student = matches.length === 1 ? matches[0] : matches.find((s) => s.id === chosen);
  const dir = student && (isIn(student, data.mode) !== flip ? "out" : "in");
  const inside = data.visitors.filter((v) => !v.out);
  const last = data.students.find((s) => s.last?.id === lastId);

  const press = (k) => {
    setTyped((t) => (k === "C" ? "" : k === "⌫" ? t.slice(0, -1) : (t + k).slice(0, 10)));
    setFlip(false);
    setChosen("");
  };

  const ok = () => {
    if (!student) return notify(matches.length ? "Choose the student." : "Check the admission number.");
    setFlip(false);
    if (dir === "in") return record(student.id, "in");
    openSheet(<OutForm student={student} />);
  };

  // physical keyboard support
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest("input,textarea,select,button") || document.querySelector(".z-50")) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("⌫");
      else if (e.key === "Enter") ok();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const setMode = (mode) => {
    if (!data.isAdmin) return notify("Only an admin can change the day type.");
    setTyped("");
    setLastId("");
    act(() => API.patch("/gate/settings", { mode }));
  };

  const signOut = (v) =>
    act(() => API.post(`/gate/visitors/${v.id}/out`), `${v.n} out. Collect tag ${v.tag}.`,
      () => act(() => API.post(`/gate/visitors/${v.id}/undo`, { reason: "Tapped by mistake" }), "Record undone"));

  const stats = [
    ["In", data.students.filter((s) => isIn(s, data.mode)).length],
    ["Not arrived", data.students.filter((s) => !s.arrived).length],
    ["Out", data.students.filter(isOut).length],
  ];

  return (
    <div className="space-y-3">
      <header className="rounded-3xl bg-gradient-to-br from-brand-orange to-brand-dark text-white p-4">
        <p className="text-sm opacity-80">{data.school} · {data.guard}</p>
        <h2 className="text-2xl font-black">{data.mode}</h2>
        <div className="grid grid-cols-4 gap-2 mt-3 text-center">
          {stats.map(([k, n]) => (
            <button key={k} className="rounded-2xl bg-white/10 p-2" onClick={() => { setFilter(k); go("students"); }}>
              <b className="block text-2xl">{n}</b><small>{k}</small>
            </button>
          ))}
          <button className="rounded-2xl bg-white/10 p-2" onClick={() => go("visitors")}>
            <b className="block text-2xl">{inside.length}</b><small>Visitors</small>
          </button>
        </div>
      </header>

      <Chips list={MODES} value={data.mode} onChange={setMode} />

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-3">
          {last && (
            <div className={`rounded-3xl p-4 text-white ${last.last.dir === "in" ? "bg-emerald-600" : "bg-amber-600"}`}>
              <p className="text-xl font-black">
                {last.n} is {last.last.dir.toUpperCase()} at {hm(last.last.t)}{last.last.late ? " (late)" : ""}
              </p>
              {last.last.dir === "in" && (
                <button className={`${chip} bg-white text-slate-900 mt-2`}
                  onClick={() => openSheet(<FlagForm logId={last.last.id} />)}>
                  {last.last.noted ? "Note saved" : "Add entry note (optional)"}
                </button>
              )}
            </div>
          )}

          <div className={`${card} space-y-3`}>
            <div className="rounded-2xl bg-brand-dark text-white text-center p-3 min-h-[132px]">
              <p className="text-4xl font-black tracking-widest">{typed || "––––"}</p>
              {!typed ? <p className="text-slate-400">Enter admission number</p>
                : !matches.length ? <p className="text-rose-300">No student with this number</p>
                : !student ? (
                  <div className="flex flex-wrap justify-center gap-2 mt-2">
                    {matches.map((s) => (
                      <button key={s.id} className={`${chip} bg-white text-slate-900`} onClick={() => setChosen(s.id)}>
                        {s.n} ({s.adm})
                      </button>
                    ))}
                  </div>
                ) : (
                  <>
                    <p className="font-bold">{student.n} · {student.c}</p>
                    <button onClick={() => setFlip(!flip)}
                      className={`${chip} text-slate-900 ${dir === "in" ? "bg-emerald-300" : "bg-amber-300"}`}>
                      Will record {dir.toUpperCase()} (tap to change)
                    </button>
                  </>
                )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, "C", 0, "⌫"].map((k) => (
                <button key={k} onClick={() => press(String(k))}
                  className="rounded-2xl bg-slate-100 py-4 text-2xl font-bold active:bg-brand-orange-light">
                  {k}
                </button>
              ))}
            </div>
            <button className={`${btn} w-full text-xl`} onClick={ok}>OK</button>
          </div>
        </div>

        <div className="space-y-2">
          <button className={`${btn} w-full`} onClick={() => openSheet(<VisitorForm />)}>+ Visitor</button>
          <h3 className="font-bold">Visitors inside</h3>
          {inside.length ? inside.map((v) => <VisitorCard key={v.id} v={v} onOut={signOut} />)
            : <Empty>No visitors inside.</Empty>}
        </div>
      </div>
    </div>
  );
}
