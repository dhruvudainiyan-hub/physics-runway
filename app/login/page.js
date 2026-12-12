"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LockKeyhole, Eye, EyeOff, Loader2, ArrowLeft } from "lucide-react";
import { supabase, supabaseReady } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";

function passwordError(err) {
  const m = (err?.message || "").toLowerCase();
  if (m.includes("invalid login") || m.includes("invalid credentials"))
    return "Mobile number or password is incorrect. No password yet? Log in with OTP instead.";
  if (m.includes("rate") || m.includes("too many") || m.includes("security purposes"))
    return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("fetch") || m.includes("network")) return "Network problem. Check your internet and try again.";
  return "Something went wrong. Please try again.";
}

async function functionError(err, fallback) {
  try {
    const j = await err.context.json();
    if (j?.error) return j.error;
  } catch {}
  return fallback;
}

const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-lg outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState("otp");
  const [step, setStep] = useState("phone");
  const [phone, setPhone] = useState("");
  const [requestId, setRequestId] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard/");
  }, [loading, user, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const switchMode = (m) => { setMode(m); setStep("phone"); setError(""); setOtp(""); };

  function phoneProblem() {
    if (!supabaseReady) return "The website is not connected to the database yet.";
    if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a valid 10-digit Indian mobile number.";
    return "";
  }

  async function sendOtp(e) {
    e?.preventDefault();
    setError("");
    const p = phoneProblem();
    if (p) return setError(p);
    setBusy(true);
    const { data, error: err } = await supabase.functions.invoke("otp-send", { body: { phone } });
    setBusy(false);
    if (err) return setError(await functionError(err, "Could not send the code. Please try again."));
    if (!data?.request_id) return setError("Could not send the code. Please try again.");
    setRequestId(data.request_id);
    setStep("code");
    setOtp("");
    setCooldown(30);
  }

  async function verifyOtp(e) {
    e.preventDefault();
    setError("");
    if (!/^\d{4,8}$/.test(otp)) return setError("Enter the code you received.");
    setBusy(true);
    const { data, error: err } = await supabase.functions.invoke("otp-verify", { body: { request_id: requestId, code: otp } });
    if (err) { setBusy(false); return setError(await functionError(err, "Could not check the code. Please try again.")); }
    if (!data?.token_hash) { setBusy(false); return setError("Could not sign you in. Please try again."); }
    const { error: vErr } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: "email" });
    if (vErr) { setBusy(false); return setError("Could not sign you in. Please try again."); }
    // Success: the page moves on automatically once the session loads.
  }

  async function passwordLogin(e) {
    e.preventDefault();
    setError("");
    const p = phoneProblem();
    if (p) return setError(p);
    if (!password) return setError("Enter your password.");
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ phone: `+91${phone}`, password });
    if (err) { setBusy(false); setError(passwordError(err)); }
  }

  return (
    <main className="flex min-h-[80vh] items-center justify-center bg-gradient-to-br from-brand-50 to-white px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-5 flex items-center gap-3">
          <span className="rounded-xl bg-brand-600 p-3 text-white"><LockKeyhole className="h-6 w-6" /></span>
          <div>
            <h1 className="text-2xl font-extrabold">Student Login</h1>
            <p className="text-sm text-slate-500">New here? Just enter your mobile number.</p>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          {[["otp", "Login with OTP"], ["password", "Login with password"]].map(([key, label]) => (
            <button key={key} type="button" onClick={() => switchMode(key)}
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${mode === key ? "bg-white text-brand-600 shadow" : "text-slate-500"}`}>
              {label}
            </button>
          ))}
        </div>

        {mode === "otp" && step === "phone" && (
          <form onSubmit={sendOtp} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-semibold">Mobile number</label>
              <div className="flex items-center gap-2">
                <span className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-lg">+91</span>
                <input className={inputCls} inputMode="numeric" maxLength={10} placeholder="10-digit number"
                  value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} />
              </div>
            </div>
            {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
              {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> Sending…</> : "Send OTP"}
            </button>
            <p className="text-center text-xs text-slate-500">We will text you a code. Your account is created automatically the first time.</p>
          </form>
        )}

        {mode === "otp" && step === "code" && (
          <form onSubmit={verifyOtp} className="space-y-4">
            <p className="text-sm text-slate-600">Code sent to <b>+91 {phone}</b></p>
            <input className={`${inputCls} text-center tracking-[0.5em]`} inputMode="numeric" maxLength={8} placeholder="••••••"
              value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} autoFocus autoComplete="one-time-code" />
            <p className="text-xs text-slate-500">The code is valid for a few minutes.</p>
            {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
              {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> Verifying…</> : "Verify and continue"}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={() => { setStep("phone"); setError(""); }} className="flex items-center gap-1 font-semibold text-slate-600">
                <ArrowLeft className="h-4 w-4" /> Change number
              </button>
              <button type="button" disabled={cooldown > 0 || busy} onClick={sendOtp} className="font-semibold text-brand-600 disabled:text-slate-400">
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
              </button>
            </div>
          </form>
        )}

        {mode === "password" && (
          <form onSubmit={passwordLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-semibold">Mobile number</label>
              <div className="flex items-center gap-2">
                <span className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-lg">+91</span>
                <input className={inputCls} inputMode="numeric" maxLength={10} placeholder="10-digit number"
                  value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold">Password</label>
              <div className="relative">
                <input className={`${inputCls} pr-12`} type={show ? "text" : "password"} value={password}
                  onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
                <button type="button" onClick={() => setShow(!show)} aria-label="Show or hide password"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">
                  {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
              {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> Logging in…</> : "Login"}
            </button>
            <p className="text-center text-xs text-slate-500">Forgot your password? Log in with OTP, then create a new one in Settings.</p>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-400">
          By continuing you agree to our <Link href="/privacy/" className="font-semibold text-brand-600">Privacy Policy</Link>.
        </p>
      </div>
    </main>
  );
}
