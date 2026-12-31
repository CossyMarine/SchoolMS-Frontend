import { useQuery } from "@tanstack/react-query";
import API from "../../api/axios";

export const card = "bg-white rounded-xl border border-slate-200";
export const input = "border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white";
export const primary = "bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-lg";

export const todayKey = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
export const addDays = (k, n) => new Date(Date.parse(`${k}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const weekday = (k) => new Date(`${k}T00:00:00Z`).getUTCDay();
export const nice = (k) =>
  new Date(`${k}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export const get = (url, params) => API.get(url, { params }).then((r) => r.data);
export const errorText = (err) => err.response?.data?.message || "Something went wrong. Try again.";

export const useClasses = () =>
  useQuery({ queryKey: ["classes"], queryFn: () => get("/classes").then((d) => d.classes || []) });

export function Skeleton({ rows = 4, className = "h-14" }) {
  return (
    <div className="space-y-2 animate-pulse motion-reduce:animate-none" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className={`rounded-xl bg-slate-200 ${className}`} />)}
    </div>
  );
}

export function ErrorBox({ error, retry }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      {errorText(error)}
      <button onClick={() => retry()} className="ml-3 font-semibold underline">Try again</button>
    </div>
  );
}

export function ClassPicker({ classes = [], value, onChange, allowAll = false }) {
  const streams = classes.find((c) => c._id === value.classId)?.streams || [];
  const pick = (classId) => {
    const first = classes.find((c) => c._id === classId)?.streams?.[0]?.name || "";
    onChange({ classId, stream: allowAll ? "" : first });
  };
  return (
    <div className="flex flex-wrap gap-2">
      <select aria-label="Class" value={value.classId} onChange={(e) => pick(e.target.value)} className={input}>
        <option value="">{allowAll ? "Whole school" : "Choose a class"}</option>
        {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
      </select>
      {streams.length > 0 && (
        <select aria-label="Stream" value={value.stream} onChange={(e) => onChange({ ...value, stream: e.target.value })} className={input}>
          {allowAll && <option value="">All streams</option>}
          {streams.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
        </select>
      )}
    </div>
  );
}
