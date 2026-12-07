"use client";
import { useEffect, useState } from "react";
import { Clock, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

const inputCls = "w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100";
const UNITS = { minutes: 1, hours: 60, days: 1440 };

function describe(closesAt, now) {
  if (!closesAt) return { text: "No closing time. Students can start this test any time.", tone: "ok" };
  const when = new Date(closesAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
  const ms = Date.parse(closesAt) - now;
  if (ms <= 0) return { text: `Closed on ${when}. Students can no longer start it.`, tone: "closed" };
  const mins = Math.floor(ms / 60000);
  const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
  const left = d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${Math.max(1, m)}m`;
  return { text: `Closes in ${left} (${when}).`, tone: "open" };
}

export default function ClosingPanel({ test, onChanged }) {
  const [now, setNow] = useState(Date.now());
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState("hours");
  const [exact, setExact] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const info = describe(test.closes_at, now);
  const tone = info.tone === "closed" ? "border-red-200 bg-red-50 text-red-800" : info.tone === "open" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-green-200 bg-green-50 text-green-800";

  async function call(key, args, okText) {
    setMsg(null);
    setBusy(key);
    const { data, error } = await supabase.rpc("adjust_test_close", { p_test_id: test.id, ...args });
    setBusy("");
    if (error || !data || data.status !== "ok") {
      return setMsg({ ok: false, text: data?.status === "invalid" ? "That time is not valid. Choose a time in the future, within 2 years." : "Could not change the closing time. Please try again." });
    }
    setMsg({ ok: true, text: okText });
    setNow(Date.now());
    onChanged();
  }

  const extendBy = (minutes, label) => call(`ext${minutes}`, { p_action: "extend", p_minutes: minutes }, `Extended by ${label}.`);

  function extendCustom() {
    const n = Number(amount);
    const total = n * UNITS[unit];
    if (!Number.isInteger(n) || n < 1 || total > 525600) return setMsg({ ok: false, text: "Enter a whole number, up to 1 year." });
    extendBy(total, `${n} ${unit}`);
  }

  function setExactTime() {
    const d = new Date(exact);
    if (!exact || Number.isNaN(d.getTime()) || d.getTime() <= Date.now()) return setMsg({ ok: false, text: "Choose a date and time in the future." });
    call("exact", { p_action: "set_at", p_at: d.toISOString() }, "Closing time set.");
  }

  const Btn = ({ k, onClick, children, danger }) => (
    <button type="button" onClick={onClick} disabled={Boolean(busy)}
      className={`rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50 ${danger ? "border-red-300 text-red-600 hover:bg-red-50" : "border-brand-600 text-brand-600 hover:bg-brand-50"}`}>
      {busy === k ? <Loader2 className="inline h-4 w-4 animate-spin" /> : children}
    </button>
  );

  return (
    <div className="card mb-6 space-y-4">
      <h2 className="flex items-center gap-2 text-lg font-bold"><Clock className="h-5 w-5 text-brand-600" /> Closing time</h2>
      <p className={`rounded-xl border p-3 text-sm font-semibold ${tone}`}>{info.text}</p>

      <div>
        <p className="mb-2 text-xs font-bold uppercase text-slate-500">Extend or reopen</p>
        <div className="flex flex-wrap gap-2">
          <Btn k="ext60" onClick={() => extendBy(60, "1 hour")}>+1 hour</Btn>
          <Btn k="ext1440" onClick={() => extendBy(1440, "1 day")}>+1 day</Btn>
          <Btn k="ext10080" onClick={() => extendBy(10080, "7 days")}>+7 days</Btn>
        </div>
        <div className="mt-2 grid grid-cols-[5rem_1fr_auto] gap-2">
          <input className={inputCls} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} aria-label="Amount" />
          <select className={inputCls} value={unit} onChange={(e) => setUnit(e.target.value)} aria-label="Unit">
            <option value="minutes">minutes</option><option value="hours">hours</option><option value="days">days</option>
          </select>
          <Btn k="custom" onClick={extendCustom}>Extend</Btn>
        </div>
        <p className="mt-1 text-xs text-slate-400">A closed test reopens for the time you add, counted from now.</p>
      </div>

      <div>
        <p className="mb-2 text-xs font-bold uppercase text-slate-500">Set an exact time</p>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <input type="datetime-local" className={inputCls} value={exact} onChange={(e) => setExact(e.target.value)} />
          <Btn k="exact" onClick={setExactTime}>Set</Btn>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Btn k="close" danger onClick={() => window.confirm("Close this test now? Students can no longer start it.") && call("close", { p_action: "close_now" }, "The test is now closed.")}>Close now</Btn>
        <Btn k="remove" danger onClick={() => call("remove", { p_action: "remove" }, "The closing time was removed.")}>Remove closing time</Btn>
      </div>
      <p className="text-xs text-slate-400">Students who already started can finish within their own time limit. Times use this device's time zone.</p>
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
    </div>
  );
    }
