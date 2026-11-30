"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";

const inputCls = "w-full min-w-0 rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100";
const classes = ["Class 10", "Class 11", "Class 12", "12th pass / Dropper"];
const exams = ["Board exams", "JEE", "NEET"];

export default function WelcomePage() {
  const router = useRouter();
  const { user, profile, loading, refreshProfile } = useAuth();
  const [f, setF] = useState({ full_name: "", class_level: "", exam_category: "Board exams", parent_name: "", city: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login/");
    else if (profile?.role === "admin" || profile?.full_name) router.replace("/dashboard/");
  }, [loading, user, profile, router]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (f.full_name.trim().length < 2) return setError("Please enter your full name.");
    if (!f.class_level) return setError("Please select your class.");
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) return setError("Enter a valid email address, or leave it empty.");
    const wantsPassword = f.password.length > 0;
    if (wantsPassword && (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)))
      return setError("Password needs 8+ characters with a letter and a number, or leave it empty.");

    setBusy(true);
    if (wantsPassword) {
      const { error: pErr } = await supabase.auth.updateUser({ password: f.password });
      if (pErr) { setBusy(false); return setError("Could not set that password. Try a different one, or leave it empty."); }
    }
    const { data, error: err } = await supabase.from("profiles").update({
      full_name: f.full_name.trim(),
      class_level: f.class_level,
      exam_category: f.exam_category,
      parent_name: f.parent_name.trim() || null,
      city: f.city.trim() || null,
      email: f.email.trim() || null,
      has_password: wantsPassword,
    }).eq("id", user.id).select();
    if (err || !data?.length) { setBusy(false); return setError("Could not save your details. Please try again."); }
    await refreshProfile();
    router.replace("/dashboard/");
  }

  if (loading || !user) {
    return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-brand-600" /></div>;
  }

  return (
    <main className="bg-gradient-to-br from-brand-50 to-white px-4 py-12">
      <div className="mx-auto w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <h1 className="text-2xl font-extrabold">Welcome! Tell us about you</h1>
        <p className="mt-1 text-sm text-slate-500">Mobile verified: +{user.phone}</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-semibold">Full name *</label>
            <input className={inputCls} value={f.full_name} onChange={set("full_name")} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold">Class *</label>
              <select className={inputCls} value={f.class_level} onChange={set("class_level")}>
                <option value="">Select</option>
                {classes.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Preparing for</label>
              <select className={inputCls} value={f.exam_category} onChange={set("exam_category")}>
                {exams.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-semibold">Parent / guardian name</label>
              <input className={inputCls} value={f.parent_name} onChange={set("parent_name")} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">City</label>
              <input className={inputCls} value={f.city} onChange={set("city")} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold">Email (optional)</label>
            <input type="email" className={inputCls} value={f.email} onChange={set("email")} />
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <label className="mb-1 block text-sm font-semibold">Create a password (optional)</label>
            <div className="relative">
              <input className={`${inputCls} pr-12`} type={show ? "text" : "password"} value={f.password} onChange={set("password")} autoComplete="new-password" />
              <button type="button" onClick={() => setShow(!show)} aria-label="Show or hide password" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">
                {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">With a password you can log in without waiting for an OTP. You can also create one later in Settings.</p>
          </div>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
            {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> Saving…</> : "Continue"}
          </button>
        </form>
      </div>
    </main>
  );
      }
