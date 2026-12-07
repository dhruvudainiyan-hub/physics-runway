"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, ListChecks, Loader2, CalendarClock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Loading, Empty, ErrorBox, PageTitle, fmtDate } from "@/components/DashUI";

const GRACE_MS = 60000;
const whenText = (iso) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function TestsPage() {
  const router = useRouter();
  const [s, setS] = useState({ loading: true, error: "", tests: [], counts: {}, attempts: [] });
  const [busyId, setBusyId] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const fetchAttempts = () =>
      supabase.from("test_attempts")
        .select("id,test_id,status,deadline,started_at,submitted_at,score,max_score,total_questions,correct_count")
        .order("started_at", { ascending: false });

    const [t, c, a] = await Promise.all([
      supabase.from("tests").select("*").eq("is_published", true).order("created_at", { ascending: false }),
      supabase.rpc("test_question_counts"),
      fetchAttempts(),
    ]);
    if (t.error || c.error || a.error) return setS((x) => ({ ...x, loading: false, error: "Could not load your tests. Please refresh." }));

    let attempts = a.data || [];
    const overdue = attempts.filter((x) => x.status === "in_progress" && Date.now() > Date.parse(x.deadline) + GRACE_MS);
    if (overdue.length) {
      await Promise.all(overdue.map((x) => supabase.rpc("submit_attempt", { p_attempt_id: x.id, p_answers: {} })));
      const again = await fetchAttempts();
      if (!again.error) attempts = again.data || [];
    }
    const counts = {};
    (c.data || []).forEach((r) => { counts[r.test_id] = r.questions; });
    setS({ loading: false, error: "", tests: t.data || [], counts, attempts });
  }, []);

  useEffect(() => { load(); }, [load]);

  async function start(t) {
    setMsg("");
    setBusyId(t.id);
    const { data, error } = await supabase.rpc("start_test", { p_test_id: t.id });
    setBusyId("");
    if (error || !data) return setMsg("Could not start the test. Please try again.");
    if (data.status === "ok") return router.push(`/take-test/?attempt=${data.attempt_id}`);
    const text = {
      closed: "This test has closed.",
      no_attempts_left: "You have used all your attempts for this test.",
      not_allowed: "This test is not open to you.",
      not_found: "This test is not available any more.",
      no_questions: "This test has no questions yet.",
      login_required: "Please log in again.",
    }[data.status] || "Could not start the test.";
    setMsg(text);
    load();
  }

  if (s.loading) return <Loading />;

  return (
    <div>
      <PageTitle title="MCQ Tests" subtitle="Timed tests with automatic marking" />
      {s.error && <ErrorBox text={s.error} />}
      {msg && <div className="mb-4"><ErrorBox text={msg} /></div>}
      {!s.error && s.tests.length === 0 && <Empty title="No tests available" text="Tests from your teachers will appear here." />}

      <div className="space-y-4">
        {s.tests.map((t) => {
          const mine = s.attempts.filter((a) => a.test_id === t.id);
          const done = mine.filter((a) => a.status === "submitted");
          const active = mine.find((a) => a.status === "in_progress" && Date.now() <= Date.parse(a.deadline) + GRACE_MS);
          const closed = Boolean(t.closes_at) && Date.now() >= Date.parse(t.closes_at);
          const canStart = Boolean(active) || (!closed && mine.length < t.max_attempts);
          const n = s.counts[t.id] || 0;
          return (
            <div key={t.id} className="card !p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-semibold text-navy-900">{t.title}</p>
                {closed && <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">Closed</span>}
              </div>
              {t.description && <p className="mt-1 text-sm text-slate-600">{t.description}</p>}
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span className="flex items-center gap-1"><ListChecks className="h-4 w-4" />{n} questions</span>
                <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{t.duration_minutes} min</span>
                <span>+{t.marks_correct} correct · −{t.marks_wrong} wrong</span>
                <span>Attempts: {mine.length} of {t.max_attempts}</span>
              </p>
              {t.closes_at && !closed && (
                <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-amber-700"><CalendarClock className="h-4 w-4" /> Closes {whenText(t.closes_at)}</p>
              )}
              {closed && <p className="mt-2 text-xs text-slate-500">This test closed on {whenText(t.closes_at)}.</p>}

              <div className="mt-3">
                {canStart ? (
                  <button onClick={() => start(t)} disabled={busyId === t.id} className="btn-primary !px-5 !py-2 text-sm disabled:opacity-60">
                    {busyId === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : active ? "Resume test" : mine.length > 0 ? "Retake test" : "Start test"}
                  </button>
                ) : closed ? (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">No longer available</span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">No attempts left</span>
                )}
              </div>

              {done.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="mb-2 text-xs font-bold uppercase text-slate-500">Your attempts</p>
                  <ul className="space-y-2">
                    {done.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                        <span>{fmtDate(a.submitted_at)} · <b>{Number(a.score)}</b> / {Number(a.max_score)}</span>
                        <Link href={`/dashboard/tests/result/?attempt=${a.id}`} className="font-semibold text-brand-600">View result</Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
        }
