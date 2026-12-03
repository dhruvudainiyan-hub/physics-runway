"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Clock, Flag, ChevronLeft, ChevronRight, Eraser, LayoutGrid, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { setNext } from "@/lib/nextRedirect";

const LETTERS = ["A", "B", "C", "D"];
const SHELL = "fixed inset-0 z-[70] flex flex-col bg-slate-50";
const imgUrl = (p) => (p ? supabase.storage.from("test-images").getPublicUrl(p).data.publicUrl : "");
const pad = (n) => String(n).padStart(2, "0");
function fmt(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `${h > 0 ? pad(h) + ":" : ""}${pad(m)}:${pad(s)}`;
}

export default function TakeTestPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [attemptId, setAttemptId] = useState("");
  const [phase, setPhase] = useState("loading");
  const [errorText, setErrorText] = useState("");
  const [test, setTest] = useState(null);
  const [answers, setAnswers] = useState({});
  const [marked, setMarked] = useState({});
  const [visited, setVisited] = useState({});
  const [current, setCurrent] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [saveState, setSaveState] = useState("saved");
  const offset = useRef(0);
  const deadlineMs = useRef(0);
  const answersRef = useRef({});
  const dirty = useRef(false);
  const submittedRef = useRef(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("attempt") || "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) { setPhase("error"); setErrorText("This test link is not valid."); return; }
    setAttemptId(id);
  }, []);

  useEffect(() => {
    if (!attemptId || authLoading) return;
    if (!user) { setNext("/dashboard/tests/"); router.replace("/login/"); return; }
    (async () => {
      const { data, error } = await supabase.rpc("get_attempt_questions", { p_attempt_id: attemptId });
      if (error || !data) { setPhase("error"); setErrorText("Could not load the test. Check your internet connection and try again."); return; }
      if (data.status === "finished") {
        await supabase.rpc("submit_attempt", { p_attempt_id: attemptId, p_answers: {} });
        router.replace(`/dashboard/tests/result/?attempt=${attemptId}`);
        return;
      }
      if (data.status !== "ok") { setPhase("error"); setErrorText("This test attempt was not found."); return; }
      const progress = data.progress && typeof data.progress === "object" ? data.progress : {};
      answersRef.current = progress;
      setAnswers(progress);
      try { setMarked(JSON.parse(localStorage.getItem(`pr_marked_${attemptId}`) || "{}")); } catch {}
      deadlineMs.current = Date.parse(data.deadline);
      offset.current = Date.parse(data.server_now) - Date.now();
      setTest(data);
      setRemaining(Math.max(0, Math.floor((deadlineMs.current - (Date.now() + offset.current)) / 1000)));
      setVisited({ [data.questions[0]?.id]: true });
      setPhase("ready");
    })();
  }, [attemptId, authLoading, user, router]);

  const doSubmit = useCallback(async () => {
    if (submittedRef.current || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError("");
    const { data, error } = await supabase.rpc("submit_attempt", { p_attempt_id: attemptId, p_answers: answersRef.current });
    submittingRef.current = false;
    if (error || !data || data.status !== "ok") {
      setSubmitting(false);
      setSubmitError("Could not submit. Check your internet connection. It will try again.");
      return;
    }
    submittedRef.current = true;
    try { localStorage.removeItem(`pr_marked_${attemptId}`); } catch {}
    router.replace(`/dashboard/tests/result/?attempt=${attemptId}`);
  }, [attemptId, router]);

  useEffect(() => {
    if (phase !== "ready") return;
    const t = setInterval(() => {
      const left = Math.max(0, Math.floor((deadlineMs.current - (Date.now() + offset.current)) / 1000));
      setRemaining(left);
      if (left <= 0) doSubmit();
    }, 1000);
    return () => clearInterval(t);
  }, [phase, doSubmit]);

  useEffect(() => {
    if (phase !== "ready") return;
    const t = setInterval(async () => {
      if (!dirty.current || submittedRef.current) return;
      dirty.current = false;
      setSaveState("saving");
      const { data, error } = await supabase.rpc("save_progress", { p_attempt_id: attemptId, p_answers: answersRef.current });
      if (error || data?.status !== "ok") { dirty.current = true; setSaveState("error"); } else setSaveState("saved");
    }, 8000);
    return () => clearInterval(t);
  }, [phase, attemptId]);

  useEffect(() => {
    if (phase !== "ready") return;
    const h = (e) => { if (!submittedRef.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [phase]);

  if (phase === "loading") {
    return <div className={`${SHELL} items-center justify-center`}><Loader2 className="h-10 w-10 animate-spin text-brand-600" /></div>;
  }
  if (phase === "error" || !test) {
    return (
      <div className={`${SHELL} items-center justify-center p-6`}>
        <div className="card max-w-md text-center">
          <p className="font-semibold">{errorText || "Something went wrong."}</p>
          <Link href="/dashboard/tests/" className="btn-primary mt-4 w-full">Back to tests</Link>
        </div>
      </div>
    );
  }

  const qs = test.questions;
  const q = qs[current];
  const total = qs.length;
  const answeredCount = qs.filter((x) => answers[x.id]).length;
  const markedCount = qs.filter((x) => marked[x.id]).length;

  function chooseOption(letter) {
    const next = { ...answersRef.current, [q.id]: letter };
    answersRef.current = next;
    dirty.current = true;
    setSaveState("pending");
    setAnswers(next);
  }
  function clearAnswer() {
    const next = { ...answersRef.current };
    delete next[q.id];
    answersRef.current = next;
    dirty.current = true;
    setSaveState("pending");
    setAnswers(next);
  }
  function toggleMark() {
    const next = { ...marked, [q.id]: !marked[q.id] };
    setMarked(next);
    try { localStorage.setItem(`pr_marked_${attemptId}`, JSON.stringify(next)); } catch {}
  }
  function go(i) {
    if (i < 0 || i >= total) return;
    setCurrent(i);
    setVisited((v) => ({ ...v, [qs[i].id]: true }));
    setPaletteOpen(false);
  }

  const lowTime = remaining !== null && remaining <= 300;
  const cellCls = (x, i) => {
    const base = "flex h-10 w-10 items-center justify-center rounded-lg text-sm font-bold";
    const ring = i === current ? " ring-2 ring-navy-900 ring-offset-1" : "";
    if (marked[x.id]) return `${base} bg-purple-500 text-white${ring}`;
    if (answers[x.id]) return `${base} bg-green-500 text-white${ring}`;
    if (visited[x.id]) return `${base} bg-red-100 text-red-700${ring}`;
    return `${base} bg-slate-200 text-slate-600${ring}`;
  };

  const palette = (
    <div className="space-y-4">
      <div className="grid grid-cols-5 gap-2">
        {qs.map((x, i) => (
          <button key={x.id} onClick={() => go(i)} className={cellCls(x, i)} aria-label={`Question ${i + 1}`}>{i + 1}</button>
        ))}
      </div>
      <ul className="space-y-1 text-xs text-slate-600">
        <li className="flex items-center gap-2"><span className="h-4 w-4 rounded bg-green-500" /> Answered</li>
        <li className="flex items-center gap-2"><span className="h-4 w-4 rounded bg-red-100 ring-1 ring-red-300" /> Not answered</li>
        <li className="flex items-center gap-2"><span className="h-4 w-4 rounded bg-purple-500" /> Marked for review</li>
        <li className="flex items-center gap-2"><span className="h-4 w-4 rounded bg-slate-200" /> Not visited</li>
      </ul>
    </div>
  );

  return (
    <div className={SHELL}>
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <p className="truncate font-bold text-navy-900">{test.title}</p>
          <p className="text-xs text-slate-500">
            +{test.marks_correct} correct · −{test.marks_wrong} wrong ·{" "}
            {saveState === "error" ? <span className="font-semibold text-red-600">Not saved. Check your internet.</span> : saveState === "saving" ? "Saving…" : "Answers saved automatically"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`flex items-center gap-1 rounded-xl px-3 py-2 font-mono text-sm font-bold ${lowTime ? "bg-red-100 text-red-700" : "bg-slate-100 text-navy-900"}`}>
            <Clock className="h-4 w-4" /> {fmt(remaining ?? 0)}
          </span>
          <button onClick={() => setPaletteOpen(true)} className="rounded-xl border border-slate-300 p-2 lg:hidden" aria-label="Question list"><LayoutGrid className="h-5 w-5" /></button>
          <button onClick={() => setConfirming(true)} className="btn-primary !px-4 !py-2 text-sm">Submit</button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[1fr_300px]">
        <main className="min-h-0 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-3xl">
            <p className="mb-2 text-sm font-bold text-brand-600">Question {current + 1} of {total}</p>
            <div className="card">
              <p className="whitespace-pre-wrap break-words text-lg font-semibold text-navy-900">{q.question}</p>
              {q.image_path && <img src={imgUrl(q.image_path)} alt="Diagram for the question" className="mt-3 max-h-72 rounded-xl border border-slate-200" />}
              <div className="mt-5 space-y-3">
                {q.options.map((text, i) => {
                  const L = LETTERS[i];
                  const on = answers[q.id] === L;
                  return (
                    <button key={L} onClick={() => chooseOption(L)}
                      className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition ${on ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-brand-200"}`}>
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${on ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"}`}>{L}</span>
                      <span className="min-w-0 whitespace-pre-wrap break-words pt-0.5">{text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
        <aside className="hidden overflow-y-auto border-l border-slate-200 bg-white p-4 lg:block">
          <p className="mb-3 text-sm font-bold">Questions</p>
          {palette}
        </aside>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
        <div className="flex gap-2">
          <button onClick={() => go(current - 1)} disabled={current === 0} className="btn-outline !px-3 !py-2 text-sm disabled:opacity-40"><ChevronLeft className="h-4 w-4" /> Previous</button>
          <button onClick={clearAnswer} disabled={!answers[q.id]} className="btn-outline !px-3 !py-2 text-sm disabled:opacity-40"><Eraser className="h-4 w-4" /> Clear</button>
        </div>
        <div className="flex gap-2">
          <button onClick={toggleMark} className={`!px-3 !py-2 text-sm ${marked[q.id] ? "btn-primary !bg-purple-600" : "btn-outline"}`}><Flag className="h-4 w-4" /> {marked[q.id] ? "Marked" : "Mark for review"}</button>
          <button onClick={() => go(current + 1)} disabled={current === total - 1} className="btn-primary !px-3 !py-2 text-sm disabled:opacity-40">Next <ChevronRight className="h-4 w-4" /></button>
        </div>
      </footer>

      {paletteOpen && (
        <div className="fixed inset-0 z-[75] flex items-end bg-black/50 lg:hidden" onClick={() => setPaletteOpen(false)}>
          <div className="max-h-[75vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="font-bold">Questions</p>
              <button onClick={() => setPaletteOpen(false)} aria-label="Close"><X className="h-5 w-5" /></button>
            </div>
            {palette}
          </div>
        </div>
      )}

      {confirming && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-md">
            <h2 className="text-xl font-bold">Submit the test?</h2>
            <ul className="mt-3 space-y-1 text-sm">
              <li>Answered: <b>{answeredCount}</b></li>
              <li>Not answered: <b>{total - answeredCount}</b></li>
              <li>Marked for review: <b>{markedCount}</b></li>
              <li>Time left: <b>{fmt(remaining ?? 0)}</b></li>
            </ul>
            <p className="mt-3 text-xs text-slate-500">You cannot change your answers after submitting.</p>
            {submitError && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}
            <div className="mt-4 flex gap-3">
              <button onClick={() => setConfirming(false)} disabled={submitting} className="btn-outline flex-1 disabled:opacity-50">Go back</button>
              <button onClick={doSubmit} disabled={submitting} className="btn-primary flex-1 disabled:opacity-60">
                {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : "Submit now"}
              </button>
            </div>
          </div>
        </div>
      )}

      {!confirming && (submitting || submitError) && (
        <div className="fixed inset-x-0 top-16 z-[85] mx-auto max-w-md px-4">
          <p className="rounded-xl bg-navy-900 p-3 text-center text-sm font-semibold text-white">
            {submitting ? "Time is up. Submitting your answers…" : submitError}
          </p>
        </div>
      )}
    </div>
  );
        }
