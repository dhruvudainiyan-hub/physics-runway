"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LockKeyhole, Eye, EyeOff, Loader2, ArrowLeft } from "lucide-react";
import { supabase, supabaseReady } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import Turnstile from "@/components/Turnstile";
import { TURNSTILE_SITE_KEY, captchaOn } from "@/lib/turnstile";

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
    if (j?.error) return { text: j.error, code: j.code || "" };
  } catch {}
  return { text: fallback, code: "E_NETWORK" };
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
  const [error, setError] = useState(null); // { text, code }
  const [cooldown, setCooldown] = useState(0);
  const [captcha, setCaptcha] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [captchaTrouble, setCaptchaTrouble] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard/");
  }, [loading, user, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const fail = (text, code = "") => setError({ text, code });
  const switchMode = (m) => { setMode(m); setStep("phone"); setError(null); setOtp(""); };

  function phoneProblem() {
    if (!supabaseReady) return "The website is not connected to the database yet.";
    if (!/^[6-9]\d{9}$/.test(phone)) return "Enter a valid 10-digit Indian mobile number.";
    return "";
  }

  async function sendOtp(e) {
    e?.preventDefault();
    setError(null);
    const p = phoneProblem();
    if (p) return fail(p);
    if (captchaOn && !captcha) return fail(captchaTrouble ? "The security check could not load. Refresh the page and try again." : "Please wait for the security check to finish, then try again.");
    setBusy(true);
    const { data, error: err } = await supabase.functions.invoke("otp-send", { body: { phone, captcha } });
    setBusy(false);
    setCaptcha("");
    setCaptchaKey((k) => k + 1);
    if (err) { const f = await functionError(err, "Could not send the code. Please try again."); return fail(f.text, f.code); }
    if (!data?.request_id) return fail("Could not send the code. Please try again.", "E_EMPTY");
    setRequestId(data.request_id);
    setStep("code");
    setOtp("");
    setCooldown(30);
  }

  async function verifyOtp(e) {
    e.preventDefault();
    setError(null);
    if (!/^\d{4,8}$/.test(otp)) return fail("Enter the code you received.");
    setBusy(true);
    const { data, error: err } = await supabase.functions.invoke("otp-verify", { body: { request_id: requestId, code: otp } });
    if (err) { setBusy(false); const f = await functionError(err, "Could not check the code. Please try again."); return fail(f.text, f.code); }
    if (!data?.token_hash) { setBusy(false); return fail("Could not sign you in. Please try again.", "E_EMPTY"); }
    const { error: vErr } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: "email" });
    if (vErr) { setBusy(false); return fail("Could not sign you in. Please try again.", "E_SESSION"); }
  }

  async function passwordLogin(e) {
    e.preventDefault();
    setError(null);
    const p = phoneProblem();
    if (p) return fail(p);
    if (!password) return fail("Enter your password.");
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ phone: `+91${phone}`, password });
    if (err) { setBusy(false); fail(passwordError(err)); }
  }

  const ErrorBox = () =>
    error ? (
      <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
        {error.text}
        {error.code && <span className="mt-1 block text-[11px] text-red-400">Reference: {error.code}</span>}
      </p>
    ) : null;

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

        {mode === "otp" && captchaOn && (
          <div className="mb-4 flex justify-center">
            <Turnstile siteKey={TURNSTILE_SITE_KEY} onToken={setCaptcha} onProblem={() => setCaptchaTrouble(true)} resetKey={captchaKey} />
          </div>
        )}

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
            <ErrorBox />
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
            <p className="text-xs text-slate-500">The code is valid for a short time. Enter it quickly.</p>
            <ErrorBox />
            <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
              {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> Verifying…</> : "Verify and continue"}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={() => { setStep("phone"); setError(null); }} className="flex items-center gap-1 font-semibold text-slate-600">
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
            <ErrorBox />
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
    </div>
  </main>
  );
}
