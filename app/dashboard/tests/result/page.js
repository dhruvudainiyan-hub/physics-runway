"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, XCircle, MinusCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Loading, ErrorBox, PageTitle } from "@/components/DashUI";

const LETTERS = ["A", "B", "C", "D"];
const imgUrl = (p) => (p ? supabase.storage.from("test-images").getPublicUrl(p).data.publicUrl : "");
const GRACE_MS = 60000;

async function fetchAttempt(id) {
  return supabase.from("test_attempts")
    .select("*, test:tests(title,show_answers,marks_correct,marks_wrong)")
    .eq("id", id).maybeSingle();
}

export default function ResultPage() {
  const [s, setS] = useState({ loading: true, error: "", attempt: null, review: null, reviewMsg: "", id: "" });
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    (async () => {
      const id = new URLSearchParams(window.location.search).get("attempt") || "";
      if (!/^[0-9a-f-]{36}$/i.test(id)) return setS((x) => ({ ...x, loading: false, error: "This result link is not valid." }));
      let { data: a, error } = await fetchAttempt(id);
      if (error || !a) return setS((x) => ({ ...x, loading: false, error: "Result not found." }));
      if (a.status === "in_progress" && Date.now() > Date.parse(a.deadline) + GRACE_MS) {
        await supabase.rpc("submit_attempt", { p_attempt_id: id, p_answers: {} });
        const again = await fetchAttempt(id);
        if (again.data) a = again.data;
      }
      let review = null;
      let reviewMsg = "";
      if (a.status === "submitted") {
        const { data: rev } = await supabase.rpc("get_attempt_review", { p_attempt_id: id });
        if (rev?.status === "ok") review = rev.questions;
        else if (rev?.status === "hidden") reviewMsg = "The correct answers are not shown for this test.";
        else reviewMsg = "The review is not available.";
      }
      setS({ loading: false, error: "", attempt: a, review, reviewMsg, id });
    })();
  }, []);

  if (s.loading) return <Loading />;
  if (s.error || !s.attempt) {
    return (
      <div>
        <ErrorBox text={s.error || "Result not found."} />
        <Link href="/dashboard/tests/" className="btn-primary mt-4">Back to tests</Link>
      </div>
    );
  }

  const a = s.attempt;
  if (a.status !== "submitted") {
    return (
      <div className="card text-center">
        <p className="font-semibold">This test is still in progress.</p>
        <Link href={`/take-test/?attempt=${s.id}`} className="btn-primary mt-4">Continue the test</Link>
      </div>
    );
  }

  const title = a.test?.title || "Test result";
  const pct = Number(a.max_score) > 0 ? Math.round((Number(a.score) / Number(a.max_score)) * 100) : 0;
  const attempted = (a.correct_count || 0) + (a.wrong_count || 0);
  const accuracy = attempted > 0 ? Math.round((a.correct_count / attempted) * 100) : 0;
  const minutes = Math.max(1, Math.round((Date.parse(a.submitted_at) - Date.parse(a.started_at)) / 60000));

  const stat = (label, value, cls = "text-navy-900") => (
    <div className="card !p-4 text-center">
      <p className={`font-heading text-2xl font-extrabold ${cls}`}>{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );

  const status = (r) => (!r.yours ? "skipped" : r.yours === r.correct ? "correct" : "wrong");
  const shown = (s.review || []).map((r, i) => ({ ...r, n: i + 1, st: status(r) })).filter((r) => filter === "all" || r.st === filter);

  return (
    <div>
      <PageTitle title={title} subtitle="Your result" />

      <div className="mb-4 rounded-3xl bg-gradient-to-br from-navy-900 to-brand-700 p-6 text-center text-white">
        <p className="text-sm text-slate-300">Your score</p>
        <p className="font-heading text-5xl font-extrabold">{Number(a.score)} <span className="text-2xl text-slate-300">/ {Number(a.max_score)}</span></p>
        <p className="mt-1 text-sm text-slate-300">{pct}% · finished in about {minutes} min</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stat("Correct", a.correct_count, "text-green-600")}
        {stat("Wrong", a.wrong_count, "text-red-600")}
        {stat("Skipped", a.skipped_count, "text-slate-500")}
        {stat("Accuracy", `${accuracy}%`, "text-brand-600")}
      </div>

      {s.review ? (
        <div>
          <div className="mb-4 flex flex-wrap gap-2">
            {[["all", "All"], ["wrong", "Wrong"], ["skipped", "Skipped"], ["correct", "Correct"]].map(([k, label]) => (
              <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-4 py-2 text-sm font-semibold ${filter === k ? "bg-navy-900 text-white" : "bg-white text-slate-600"}`}>{label}</button>
            ))}
          </div>
          {shown.length === 0 && <p className="card text-center text-sm text-slate-500">No questions in this group.</p>}
          <div className="space-y-4">
            {shown.map((r) => (
              <div key={r.id} className="card !p-4">
                <div className="flex items-start gap-2">
                  {r.st === "correct" ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" /> : r.st === "wrong" ? <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" /> : <MinusCircle className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />}
                  <p className="whitespace-pre-wrap break-words font-semibold text-navy-900">{r.n}. {r.question}</p>
                </div>
                {r.image_path && <img src={imgUrl(r.image_path)} alt="Diagram for the question" className="mt-3 max-h-60 rounded-xl border border-slate-200" />}
                <ul className="mt-3 space-y-2 text-sm">
                  {r.options.map((text, i) => {
                    const L = LETTERS[i];
                    const right = r.correct === L;
                    const mine = r.yours === L;
                    const cls = right ? "border-green-300 bg-green-50" : mine ? "border-red-300 bg-red-50" : "border-slate-200";
                    return (
                      <li key={L} className={`break-words rounded-lg border px-3 py-2 ${cls}`}>
                        <b>{L})</b> {text}
                        {right && <span className="ml-2 text-xs font-bold text-green-700">Correct answer</span>}
                        {mine && !right && <span className="ml-2 text-xs font-bold text-red-700">Your answer</span>}
                        {mine && right && <span className="ml-2 text-xs font-bold text-green-700">(your answer)</span>}
                      </li>
                    );
                  })}
                </ul>
                {r.st === "skipped" && <p className="mt-2 text-xs font-semibold text-slate-500">You skipped this question.</p>}
                {r.explanation && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><b>Explanation:</b> {r.explanation}</p>}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="card text-center text-sm text-slate-500">{s.reviewMsg}</p>
      )}

      <Link href="/dashboard/tests/" className="btn-outline mt-6">Back to tests</Link>
    </div>
  );
    }
