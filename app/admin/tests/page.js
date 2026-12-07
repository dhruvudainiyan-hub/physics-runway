"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Eye, EyeOff, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import TestSettingsForm from "@/components/TestSettingsForm";
import { Loading, Empty, ErrorBox } from "@/components/DashUI";

const whenText = (iso) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function statusChip(t) {
  if (!t.is_published) return { text: "Draft", cls: "bg-slate-100 text-slate-500" };
  if (t.closes_at && Date.now() >= Date.parse(t.closes_at)) return { text: `Closed ${whenText(t.closes_at)}`, cls: "bg-red-50 text-red-700" };
  if (t.closes_at) return { text: `Published · closes ${whenText(t.closes_at)}`, cls: "bg-amber-50 text-amber-800" };
  return { text: "Published · no closing time", cls: "bg-green-50 text-green-700" };
}

export default function TestsAdmin() {
  const router = useRouter();
  const [s, setS] = useState({ loading: true, error: "", tests: [], batches: [], qCount: {}, aCount: {} });
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = useCallback(async () => {
    const [t, b, q, a] = await Promise.all([
      supabase.from("tests").select("*").order("created_at", { ascending: false }),
      supabase.from("batches").select("id,name").order("name"),
      supabase.from("test_questions").select("test_id"),
      supabase.from("test_attempts").select("test_id"),
    ]);
    if (t.error || b.error || q.error || a.error) return setS((x) => ({ ...x, loading: false, error: "Could not load tests. Please refresh." }));
    const count = (rows) => rows.reduce((m, r) => { m[r.test_id] = (m[r.test_id] || 0) + 1; return m; }, {});
    setS({ loading: false, error: "", tests: t.data || [], batches: b.data || [], qCount: count(q.data || []), aCount: count(a.data || []) });
  }, []);

  useEffect(() => { load(); }, [load]);

  async function create(values) {
    const { data, error } = await supabase.from("tests").insert({ ...values, is_published: false }).select("id").single();
    if (error || !data) return { ok: false, text: "Could not create the test. Please try again." };
    router.push(`/admin/tests/edit/?id=${data.id}`);
    return { ok: true, text: "Created. Opening the question editor…" };
  }

  async function togglePublish(t) {
    setMsg(null);
    if (t.is_published) {
      const { error } = await supabase.from("tests").update({ is_published: false }).eq("id", t.id);
      if (error) return setMsg("Could not unpublish the test. Please try again.");
    } else {
      const { data, error } = await supabase.rpc("publish_test", { p_test_id: t.id });
      if (error || !data) return setMsg("Could not publish the test. Please try again.");
      if (data.status === "no_questions") return setMsg("Add at least one question before publishing.");
      if (data.status !== "ok") return setMsg("Could not publish the test. Please try again.");
    }
    load();
  }

  async function remove(t) {
    if (!window.confirm(`Delete "${t.title}"?\n\nThis also deletes its questions and every student's attempts. This cannot be undone.`)) return;
    const { data: imgs } = await supabase.from("test_questions").select("image_path").eq("test_id", t.id);
    const { error } = await supabase.from("tests").delete().eq("id", t.id);
    if (error) return setMsg("Could not delete the test.");
    const paths = (imgs || []).map((i) => i.image_path).filter(Boolean);
    if (paths.length) await supabase.storage.from("test-images").remove(paths);
    load();
  }

  if (s.loading) return <Loading />;
  const batchName = (id) => s.batches.find((b) => b.id === id)?.name;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">MCQ Tests</h1>
          <p className="text-sm text-slate-500">Timed multiple-choice tests with automatic marking</p>
        </div>
        <button onClick={() => setCreating(!creating)} className="btn-primary !py-2.5">
          {creating ? <><X className="h-5 w-5" /> Close</> : <><Plus className="h-5 w-5" /> New test</>}
        </button>
      </div>

      {s.error && <ErrorBox text={s.error} />}
      {msg && <div className="mb-4"><ErrorBox text={msg} /></div>}

      {creating && (
        <div className="card mb-6">
          <h2 className="mb-4 text-lg font-bold">New test</h2>
          <TestSettingsForm batches={s.batches} submitLabel="Create and add questions" onSubmit={create} />
        </div>
      )}

      {!s.error && s.tests.length === 0 && <Empty title="No tests yet" text="Tap New test to create your first one." />}

      <div className="space-y-3">
        {s.tests.map((t) => {
          const chip = statusChip(t);
          return (
            <div key={t.id} className="card !p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-navy-900">{t.title}</p>
                  <p className="text-xs text-slate-500">
                    {(s.qCount[t.id] || 0)} questions · {t.duration_minutes} min · +{t.marks_correct} / −{t.marks_wrong} · {t.batch_id ? `${batchName(t.batch_id) || "Batch"} only` : "All logged-in students"}
                  </p>
                  <p className="mt-1 text-xs">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${chip.cls}`}>{chip.text}</span>
                    <span className="ml-2 text-slate-500">{s.aCount[t.id] || 0} attempt(s)</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/admin/tests/edit/?id=${t.id}`} className="btn-outline !px-3 !py-2 text-sm"><Pencil className="h-4 w-4" /> Questions</Link>
                  <button onClick={() => togglePublish(t)} className="btn-outline !px-3 !py-2 text-sm">
                    {t.is_published ? <><EyeOff className="h-4 w-4" /> Unpublish</> : <><Eye className="h-4 w-4" /> Publish</>}
                  </button>
                  <button onClick={() => remove(t)} className="rounded-xl border-2 border-red-200 px-3 py-2 text-red-600 hover:bg-red-50" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
        }
