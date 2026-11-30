"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, ChevronDown, Loader2, KeyRound, RefreshCw, Copy, Check } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Loading, Empty, ErrorBox } from "@/components/DashUI";

const inputCls = "w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100";
const today = () => new Date().toISOString().slice(0, 10);

function genPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const arr = new Uint32Array(10);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("") + "a7";
}

export default function StudentsPage() {
  const [s, setS] = useState({ loading: true, error: "", students: [], enrollments: [], batches: [] });
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);
  const [pick, setPick] = useState({ batch: "", until: "" });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [pw, setPw] = useState({});
  const [pwBusy, setPwBusy] = useState("");
  const [pwMsg, setPwMsg] = useState(null);
  const [pwDone, setPwDone] = useState(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const [p, e, b] = await Promise.all([
      supabase.from("profiles").select("id,full_name,phone,class_level,exam_category,city,created_at").eq("role", "student").order("created_at", { ascending: false }),
      supabase.from("enrollments").select("id,student_id,batch_id,status,expires_on,batch:batches(name)"),
      supabase.from("batches").select("id,name,is_active").order("name"),
    ]);
    if (p.error || e.error || b.error) return setS((x) => ({ ...x, loading: false, error: "Could not load students. Please refresh." }));
    setS({ loading: false, error: "", students: p.data || [], enrollments: e.data || [], batches: b.data || [] });
  }, []);

  useEffect(() => { load(); }, [load]);

  async function run(fn, okText) {
    setBusy(true); setNote("");
    const { error } = await fn();
    setBusy(false);
    if (error) return setNote(error.code === "23505" ? "This student is already in that batch." : "That did not work. Please try again.");
    setNote(okText || "");
    await load();
  }

  async function resetPassword(st) {
    const password = (pw[st.id] || "").trim();
    setPwMsg(null);
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
      return setPwMsg({ ok: false, text: "Password needs 8+ characters with a letter and a number." });
    setPwBusy(st.id);
    const { error: err } = await supabase.functions.invoke("reset-student-password", { body: { student_id: st.id, password } });
    setPwBusy("");
    if (err) {
      let msg = "Could not reset the password.";
      try { const j = await err.context.json(); if (j?.error) msg = j.error; } catch {}
      return setPwMsg({ ok: false, text: msg });
    }
    setPwDone({ id: st.id, phone: String(st.phone || "").slice(-10), password });
    setPw((p) => ({ ...p, [st.id]: "" }));
  }

  async function copyDetails() {
    const text = `Physics Runway login\nMobile: ${pwDone.phone}\nNew password: ${pwDone.password}`;
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  }

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return s.students.filter((x) => !t || (x.full_name || "").toLowerCase().includes(t) || (x.phone || "").includes(t.replace(/\D/g, "") || "~"));
  }, [q, s.students]);

  if (s.loading) return <Loading />;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold">Students</h1>
        <p className="text-sm text-slate-500">{s.students.length} signed up. Students create their own account by logging in with an OTP. You can enroll them in batches and reset their passwords.</p>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input className={`${inputCls} !py-3 pl-10`} placeholder="Search by name or mobile number" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {s.error && <ErrorBox text={s.error} />}
      {!s.error && list.length === 0 && <Empty title="No students found" text={s.students.length ? "Try a different search." : "Students appear here after they log in for the first time."} />}

      <div className="space-y-3">
        {list.map((st) => {
          const mine = s.enrollments.filter((e) => e.student_id === st.id);
          const taken = mine.map((e) => e.batch_id);
          const free = s.batches.filter((b) => b.is_active && !taken.includes(b.id));
          const isOpen = open === st.id;
          return (
            <div key={st.id} className="card !p-4">
              <button onClick={() => { setOpen(isOpen ? null : st.id); setPick({ batch: "", until: "" }); setNote(""); setPwMsg(null); setPwDone(null); }} className="flex w-full items-center justify-between gap-3 text-left">
                <div className="min-w-0">
                  <p className="font-semibold text-navy-900">{st.full_name || "Not completed sign-up"}</p>
                  <p className="text-xs text-slate-500">+{st.phone} · {[st.class_level, st.exam_category].filter(Boolean).join(" · ") || "No class yet"}</p>
                  <p className="mt-1 text-xs text-slate-500">{mine.filter((e) => e.status === "active").length} active batch(es)</p>
                </div>
                <ChevronDown className={`h-5 w-5 shrink-0 transition ${isOpen ? "rotate-180" : ""}`} />
              </button>

              {isOpen && (
                <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                  <p className="text-sm font-bold">Batches</p>
                  {mine.length === 0 && <p className="text-sm text-slate-500">Not enrolled in any batch.</p>}
                  {mine.map((e) => {
                    const expired = e.expires_on && e.expires_on < today();
                    return (
                      <div key={e.id} className="rounded-xl bg-slate-50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold">{e.batch?.name}</p>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${e.status === "active" && !expired ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                            {e.status === "revoked" ? "Revoked" : expired ? "Expired" : "Active"}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                          <label className="text-slate-500">Access until</label>
                          <input type="date" defaultValue={e.expires_on || ""} className="rounded-lg border border-slate-300 px-2 py-1"
                            onChange={(ev) => run(() => supabase.from("enrollments").update({ expires_on: ev.target.value || null }).eq("id", e.id))} />
                          <button disabled={busy} onClick={() => run(() => supabase.from("enrollments").update({ status: e.status === "active" ? "revoked" : "active" }).eq("id", e.id))}
                            className="rounded-lg border border-brand-600 px-3 py-1 font-semibold text-brand-600">{e.status === "active" ? "Revoke access" : "Restore access"}</button>
                          <button disabled={busy} onClick={() => window.confirm("Remove this student from the batch?") && run(() => supabase.from("enrollments").delete().eq("id", e.id))}
                            className="rounded-lg border border-red-300 px-3 py-1 font-semibold text-red-600">Remove</button>
                        </div>
                      </div>
                    );
                  })}

                  <div className="rounded-xl border border-dashed border-brand-200 p-3">
                    <p className="mb-2 text-sm font-bold">Enroll in a batch</p>
                    {free.length === 0 ? (
                      <p className="text-sm text-slate-500">No other active batches available. <Link href="/admin/batches/" className="font-semibold text-brand-600">Create one</Link>.</p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                        <select className={inputCls} value={pick.batch} onChange={(e) => setPick({ ...pick, batch: e.target.value })}>
                          <option value="">Choose batch</option>
                          {free.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                        <input type="date" className={inputCls} value={pick.until} onChange={(e) => setPick({ ...pick, until: e.target.value })} title="Access until (optional)" />
                        <button disabled={busy || !pick.batch} className="btn-primary !py-2.5 text-sm disabled:opacity-50"
                          onClick={() => run(() => supabase.from("enrollments").insert({ student_id: st.id, batch_id: pick.batch, expires_on: pick.until || null }), "Student enrolled.").then(() => setPick({ batch: "", until: "" }))}>
                          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enroll"}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="mb-2 flex items-center gap-1 text-sm font-bold"><KeyRound className="h-4 w-4" /> Reset password</p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input className={inputCls} placeholder="New password (8+ characters, letter and number)" value={pw[st.id] || ""} onChange={(e) => setPw((p) => ({ ...p, [st.id]: e.target.value }))} />
                      <button type="button" onClick={() => setPw((p) => ({ ...p, [st.id]: genPassword() }))} className="btn-outline shrink-0 !px-3 !py-2 text-sm" aria-label="Generate password"><RefreshCw className="h-4 w-4" /></button>
                      <button type="button" disabled={pwBusy === st.id} onClick={() => resetPassword(st)} className="btn-primary shrink-0 !py-2.5 text-sm disabled:opacity-60">
                        {pwBusy === st.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Set password"}
                      </button>
                    </div>
                    {pwMsg && <p className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-700">{pwMsg.text}</p>}
                    {pwDone && pwDone.id === st.id && (
                      <div className="mt-2 rounded-lg bg-green-50 p-3 text-sm text-green-800">
                        <p className="font-semibold">Password changed.</p>
                        <p>Mobile: <b>{pwDone.phone}</b> · New password: <b>{pwDone.password}</b></p>
                        <p className="text-xs">Shown only now. Copy it before leaving.</p>
                        <button onClick={copyDetails} className="btn-outline mt-2 !px-3 !py-1.5 text-xs">{copied ? <><Check className="h-4 w-4" /> Copied</> : <><Copy className="h-4 w-4" /> Copy login details</>}</button>
                      </div>
                    )}
                  </div>

                  {note && <p className="rounded-lg bg-slate-100 p-2 text-sm">{note}</p>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
        }
