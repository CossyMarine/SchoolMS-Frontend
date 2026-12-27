export const MODES = ["Normal day", "Opening day", "Open day", "Closing day"];

export const day = (t = Date.now()) => new Date(t).toLocaleDateString("en-CA");
export const hm = (t = Date.now()) =>
  new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export function isIn(s, mode) {
  const l = s.last;
  if (!l) return mode === "Closing day";
  if (["Opening day", "Open day"].includes(mode) && day(l.t) !== day()) return false;
  return l.dir === "in";
}
export const isOut = (s) => s.last?.dir === "out" && (day(s.last.t) === day() || !!s.last.back);
export const isOverdue = (s) => {
  const l = s.last;
  return l?.dir === "out" && !!l.back && (day(l.t) < day() || hm() > l.back);
};

// typed number can be the full admission number or just its last part
export function matchStudents(students, typed) {
  if (!typed) return [];
  const exact = students.filter((s) => s.adm === typed);
  if (exact.length) return exact;
  return students.filter((s) => {
    const tail = s.adm.match(/(\d+)\D*$/)?.[1];
    return tail && Number(tail) === Number(typed);
  });
}

export const detail = (l) =>
  [
    l.reason,
    l.approver && `approved: ${l.approver}`,
    l.back && `back by ${l.back}`,
    l.collector && `collected by ${l.collector}`,
    l.carried && `carried: ${l.carried}`,
    l.late && "LATE",
    l.flag && `FLAG ${l.flag}: ${l.found}; ${l.action}; witness ${l.witness || "none"}`,
  ].filter(Boolean).join(", ");

export function downloadCsv(name, rows) {
  const cell = (x) => `"${String(x ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")]));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
