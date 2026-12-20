// src/components/admin/MessagesTab.jsx
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import API from "../../api/axios";

const card = "bg-white rounded-xl border border-slate-200";
const lbl = "block text-[11px] font-bold uppercase text-slate-600 mb-1";
const inp =
  "w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:border-orange-500";

const AUDIENCES = [
  ["parents", "Parents / guardians (all)"],
  ["class", "A specific class (parents)"],
  ["fee-balance", "Parents with a fee balance"],
  ["students", "Students with a login"],
  ["teachers", "All teachers"],
  ["all", "Everyone with an account"],
];

const CHANNELS = [
  ["sms", "SMS", "fa-comment-sms"],
  ["whatsapp", "WhatsApp", "fa-whatsapp"],
  ["email", "Email", "fa-envelope"],
  ["in-app", "In-app", "fa-bell"],
];

const TEMPLATES = [
  ["Fee reminder", "Fee reminder", "Dear parent, this is a reminder that your child's school fees balance is outstanding. Kindly clear it at your earliest convenience. Thank you."],
  ["Closing day", "School closing", "Dear parent, school closes for the term this Friday. Learners should be picked up by 12:00 noon. Thank you."],
  ["Meeting", "Parents meeting", "Dear parent, you are invited to a parents meeting at the school. Your attendance is highly appreciated."],
];

export default function MessagesTab() {
  const [classes, setClasses] = useState([]);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const [audience, setAudience] = useState("parents");
  const [classId, setClassId] = useState("");
  const [minBalance, setMinBalance] = useState("");
  const [channels, setChannels] = useState(["sms"]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);

  const filter = useMemo(() => {
    const f = { audience };
    if (audience === "class") f.classId = classId;
    if (audience === "fee-balance") {
      if (classId) f.classId = classId;
      if (minBalance !== "") f.feeBalanceMin = Number(minBalance);
    }
    return f;
  }, [audience, classId, minBalance]);

  const loadHistory = async () => {
    try {
      const res = await API.get("/messages/history");
      setHistory(res.data.messages);
    } catch {
      /* history is optional */
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    API.get("/classes").then((res) => setClasses(res.data.classes)).catch(() => {});
    loadHistory();
  }, []);

  // live recipient count (debounced)
  useEffect(() => {
    if (audience === "class" && !classId) { setPreview(null); return; }
    setPreviewing(true);
    const t = setTimeout(async () => {
      try {
        const res = await API.post("/messages/preview", { filter });
        setPreview(res.data);
      } catch {
        setPreview(null);
      } finally {
        setPreviewing(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [filter, audience, classId]);

  const toggleChannel = (c) =>
    setChannels((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  const reach = (c) => {
    if (!preview) return null;
    if (c === "sms" || c === "whatsapp") return preview.withPhone;
    if (c === "email") return preview.withEmail;
    return preview.withAccount;
  };

  const channelWarnings = preview
    ? channels.filter((c) => reach(c) === 0).map((c) => CHANNELS.find((x) => x[0] === c)[1])
    : [];

  const smsLen = body.length;
  const smsParts = Math.max(1, Math.ceil(smsLen / 160));

  const canSend =
    body.trim() && channels.length > 0 && !(audience === "class" && !classId) && !sending;

  const handleSend = async () => {
    if (!canSend) return;
    const who = preview ? `${preview.total} recipient${preview.total === 1 ? "" : "s"}` : "the selected audience";
    if (!confirm(`Send this message to ${who} via ${channels.join(", ")}? This can't be undone.`)) return;

    setSending(true);
    try {
      const res = await API.post("/messages/send", {
        title: title.trim() || undefined,
        body: body.trim(),
        channels,
        filter,
      });
      toast.success(`Sent to ${res.data.recipientCount} recipient(s)`);
      setBody("");
      setTitle("");
      loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold">Messages</h2>
        <p className="text-xs text-slate-500">Send notices by SMS, WhatsApp, email or in-app</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        {/* compose */}
        <div className={`${card} p-5 space-y-4 lg:col-span-2`}>
          <h3 className="font-bold text-sm">New message</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={lbl}>Send to</label>
              <select value={audience} onChange={(e) => { setAudience(e.target.value); setClassId(""); }} className={inp}>
                {AUDIENCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>

            {(audience === "class" || audience === "fee-balance") && (
              <div>
                <label className={lbl}>{audience === "class" ? "Class" : "Class (optional)"}</label>
                <select value={classId} onChange={(e) => setClassId(e.target.value)} className={inp}>
                  <option value="">{audience === "class" ? "Select class…" : "All classes"}</option>
                  {classes.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
            )}
          </div>

          {audience === "fee-balance" && (
            <div className="max-w-xs">
              <label className={lbl}>Minimum balance (KES, optional)</label>
              <input type="number" min="0" value={minBalance} onChange={(e) => setMinBalance(e.target.value)} placeholder="e.g. 5000" className={inp} />
            </div>
          )}

          {/* live reach */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-xs">
            {audience === "class" && !classId ? (
              <span className="text-slate-500">Choose a class to see how many people will receive this.</span>
            ) : previewing && !preview ? (
              <span className="text-slate-400">Counting recipients…</span>
            ) : preview ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                <span className="font-bold text-sm">{preview.total} recipient{preview.total === 1 ? "" : "s"}</span>
                <span className="text-slate-500"><i className="fa-solid fa-phone mr-1" />{preview.withPhone} with phone</span>
                <span className="text-slate-500"><i className="fa-solid fa-envelope mr-1" />{preview.withEmail} with email</span>
                <span className="text-slate-500"><i className="fa-solid fa-bell mr-1" />{preview.withAccount} with an app account</span>
              </div>
            ) : (
              <span className="text-slate-400">Recipient count unavailable.</span>
            )}
          </div>

          <div>
            <p className={lbl}>Channels</p>
            <div className="flex flex-wrap gap-2">
              {CHANNELS.map(([key, label, icon]) => {
                const on = channels.includes(key);
                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => toggleChannel(key)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold ${
                      on ? "border-orange-500 bg-orange-50 text-orange-600" : "border-slate-300 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <i className={`${key === "whatsapp" ? "fa-brands" : "fa-solid"} ${icon}`} />
                    {label}
                  </button>
                );
              })}
            </div>
            {channelWarnings.length > 0 && (
              <p className="text-[11px] text-amber-700 mt-2">
                <i className="fa-solid fa-triangle-exclamation mr-1" />
                Nobody in this audience can be reached by {channelWarnings.join(" / ")}.
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold uppercase text-slate-600">Message</label>
              <div className="flex gap-1.5 flex-wrap justify-end">
                {TEMPLATES.map(([name, t, text]) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() => { setTitle(t); setBody(text); }}
                    className="text-[10px] font-semibold px-2 py-1 rounded-full border border-slate-300 text-slate-600 hover:border-orange-400 hover:text-orange-600"
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <input placeholder="Title (used for email and in-app)" value={title} onChange={(e) => setTitle(e.target.value)} className={`${inp} mb-2`} />
            <textarea rows={5} placeholder="Write your message…" value={body} onChange={(e) => setBody(e.target.value)} className={inp} />
            <p className="text-[11px] text-slate-400 mt-1 text-right">
              {smsLen} characters{channels.includes("sms") ? ` · ${smsParts} SMS part${smsParts > 1 ? "s" : ""} each` : ""}
            </p>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-200">
            <button
              onClick={handleSend}
              disabled={!canSend}
              className="flex items-center gap-2 px-5 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-lg disabled:opacity-50"
            >
              <i className="fa-solid fa-paper-plane" />
              {sending ? "Sending…" : "Send message"}
            </button>
          </div>
        </div>

        {/* history */}
        <div className={`${card} overflow-hidden self-start`}>
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-sm">Recent messages</h3>
            <button onClick={loadHistory} title="Refresh" className="text-slate-400 hover:text-orange-600">
              <i className="fa-solid fa-rotate" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-[40rem] overflow-y-auto">
            {historyLoading ? (
              <p className="px-5 py-8 text-center text-xs text-slate-400">Loading…</p>
            ) : history.length === 0 ? (
              <div className="px-5 py-10 text-center text-slate-500 text-sm">
                <i className="fa-solid fa-inbox text-2xl text-slate-300 mb-2 block" />
                No messages sent yet
              </div>
            ) : (
              history.map((m) => (
                <div key={m._id} className="px-5 py-4 text-xs space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold truncate">{m.title || "(No title)"}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">{new Date(m.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-slate-600 line-clamp-3">{m.body}</p>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {m.channels.map((c) => {
                      const r = m.deliveryResults?.[c === "in-app" ? "" : c];
                      return (
                        <span key={c} className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-slate-100 text-slate-600">
                          {c}{r?.attempted ? ` · ${r.sent}/${r.attempted}` : ""}
                          {r?.failed ? <span className="text-red-600"> ({r.failed} failed)</span> : null}
                        </span>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {m.recipientCount} recipients{m.sender?.fullName ? ` · ${m.sender.fullName}` : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
