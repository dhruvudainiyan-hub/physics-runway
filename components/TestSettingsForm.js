"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";

const inputCls = "w-full min-w-0 rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100";
const UNITS = { minutes: 1, hours: 60, days: 1440 };

function splitMinutes(total) {
  if (!total) return { amount: "1", unit: "days" };
  if (total % 1440 === 0) return { amount: String(total / 1440), unit: "days" };
  if (total % 60 === 0) return { amount: String(total / 60), unit: "hours" };
  return { amount: String(total), unit: "minutes" };
}

export default function TestSettingsForm({ initial, batches, submitLabel, onSubmit }) {
  const startClose = splitMinutes(initial?.close_after_minutes);
  const [f, setF] = useState({
    title: initial?.title ?? "",
    description: initial?.description ?? "",
    duration_minutes: String(initial?.duration_minutes ?? 60),
    marks_correct: String(initial?.marks_correct ?? 4),
    marks_wrong: String(initial?.marks_wrong ?? 1),
    batch_id: initial?.batch_id ?? "",
    max_attempts: String(initial?.max_attempts ?? 1),
    show_answers: initial?.show_answers ?? true,
    close_mode: initial?.close_after_minutes ? "after" : "none",
    close_amount: startClose.amount,
    close_unit: startClose.unit,
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    const duration = Number(f.duration_minutes);
    const mc = Number(f.marks_correct);
    const mw = Number(f.marks_wrong);
    const att = Number(f.max_attempts);
    if (f.title.trim().length < 3 || f.title.length > 120) return setMsg({ ok: false, text: "The title must be 3 to 120 characters." });
    if (f.description.length > 500) return setMsg({ ok: false, text: "The description must be under 500 characters." });
    if (!Number.isInteger(duration) || duration < 1 || duration > 360) return setMsg({ ok: false, text: "Duration must be a whole number of minutes, from 1 to 360." });
    if (f.marks_correct === "" || !(mc >= 0 && mc <= 100)) return setMsg({ ok: false, text: "Marks per correct answer must be from 0 to 100." });
    if (f.marks_wrong === "" || !(mw >= 0 && mw <= 100)) return setMsg({ ok: false, text: "Marks lost per wrong answer must be from 0 to 100 (use 0 for no negative marking)." });
    if (!Number.isInteger(att) || att < 1 || att > 20) return setMsg({ ok: false, text: "Attempts allowed must be from 1 to 20." });

    let closeMinutes = null;
    if (f.close_mode === "after") {
      const n = Number(f.close_amount);
      closeMinutes = n * UNITS[f.close_unit];
      if (!Number.isInteger(n) || n < 1 || closeMinutes > 525600) return setMsg({ ok: false, text: "Enter a whole number for the closing time, up to 1 year." });
    }

    setBusy(true);
    const res = await onSubmit({
      title: f.title.trim(),
      description: f.description.trim() || null,
      duration_minutes: duration,
      marks_correct: mc,
      marks_wrong: mw,
      batch_id: f.batch_id || null,
      max_attempts: att,
      show_answers: f.show_answers,
      close_after_minutes: closeMinutes,
    });
    setBusy(false);
    setMsg(res.ok ? { ok: true, text: res.text || "Saved." } : { ok: false, text: res.text || "Could not save. Please try again." });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="mb-1 block text-sm font-semibold">Test title *</label>
        <input className={inputCls} value={f.title} onChange={set("title")} placeholder="Class 11 Physics: Kinematics Test 1" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-semibold">Description</label>
        <textarea rows={2} className={inputCls} value={f.description} onChange={set("description")} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-sm font-semibold">Time limit (minutes) *</label>
          <input className={inputCls} inputMode="numeric" value={f.duration_minutes} onChange={set("duration_minutes")} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold">Marks per correct *</label>
          <input className={inputCls} inputMode="decimal" value={f.marks_correct} onChange={set("marks_correct")} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold">Marks lost per wrong *</label>
          <input className={inputCls} inputMode="decimal" value={f.marks_wrong} onChange={set("marks_wrong")} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-semibold">Who can take it</label>
          <select className={inputCls} value={f.batch_id} onChange={set("batch_id")}>
            <option value="">All logged-in students</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.name} only</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold">Attempts allowed per student</label>
          <input className={inputCls} inputMode="numeric" value={f.max_attempts} onChange={set("max_attempts")} />
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 p-4">
        <label className="mb-1 block text-sm font-semibold">When does the test close?</label>
        <select className={inputCls} value={f.close_mode} onChange={set("close_mode")}>
          <option value="none">Never (open until I close it)</option>
          <option value="after">After I publish it</option>
        </select>
        {f.close_mode === "after" && (
          <div className="mt-3 grid grid-cols-[6rem_1fr] gap-3">
            <input className={inputCls} inputMode="numeric" value={f.close_amount} onChange={(e) => setF({ ...f, close_amount: e.target.value.replace(/\D/g, "") })} aria-label="Amount" />
            <select className={inputCls} value={f.close_unit} onChange={set("close_unit")} aria-label="Unit">
              <option value="minutes">minutes</option><option value="hours">hours</option><option value="days">days</option>
            </select>
          </div>
        )}
        <p className="mt-2 text-xs text-slate-500">The countdown starts when you tap Publish. For a test that is already published, use the Closing time box on this page.</p>
      </div>

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={f.show_answers} onChange={(e) => setF({ ...f, show_answers: e.target.checked })} />
        Show correct answers and explanations after the student submits
      </label>
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60 sm:w-auto">
        {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> Saving…</> : submitLabel}
      </button>
    </form>
  );
    }
