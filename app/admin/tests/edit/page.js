"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2, Pencil, ArrowUp, ArrowDown, Loader2, Upload, X, ListPlus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import TestSettingsForm from "@/components/TestSettingsForm";
import ClosingPanel from "@/components/ClosingPanel";
import { Loading, ErrorBox } from "@/components/DashUI";

const inputCls = "w-full min-w-0 rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100";
const IMG_BUCKET = "test-images";
const imgUrl = (p) => (p ? supabase.storage.from(IMG_BUCKET).getPublicUrl(p).data.publicUrl : "");

/* ---------- one question: add or edit ---------- */
function QuestionEditor({ testId, initial, onSave, onCancel }) {
  const [f, setF] = useState({
    question: initial?.question ?? "",
    a: initial?.option_a ?? "", b: initial?.option_b ?? "", c: initial?.option_c ?? "", d: initial?.option_d ?? "",
    correct: initial?.correct_option ?? "",
    explanation: initial?.explanation ?? "",
    image_path: initial?.image_path ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function pickImage(file) {
    setMsg(null);
    if (!file) return;
    const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
    if (!ext) return setMsg({ ok: false, text: "Only JPG, PNG or WebP images are allowed." });
    if (file.size > 3 * 1024 * 1024) return setMsg({ ok: false, text: "The image is too large. The limit is 3 MB." });
    setImgBusy(true);
    const path = `${testId}/${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from(IMG_BUCKET).upload(path, file, { contentType: file.type });
    setImgBusy(false);
    if (up.error) return setMsg({ ok: false, text: "Image upload failed. Please try again." });
    setF((p) => ({ ...p, image_path: path }));
  }

  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    const q = f.question.trim();
    const opts = [f.a, f.b, f.c, f.d].map((x) => x.trim());
    if (q.length < 3 || q.length > 2000) return setMsg({ ok: false, text: "The question must be 3 to 2000 characters." });
    if (opts.some((o) => o.length < 1 || o.length > 500)) return setMsg({ ok: false, text: "Fill all four options (up to 500 characters each)." });
    if (!f.correct) return setMsg({ ok: false, text: "Choose the correct option." });
    if (f.explanation.length > 2000) return setMsg({ ok: false, text: "The explanation is too long (2000 characters at most)." });
    setBusy(true);
    const res = await onSave({
      question: q, option_a: opts[0], option_b: opts[1], option_c: opts[2], option_d: opts[3],
      correct_option: f.correct, explanation: f.explanation.trim() || null, image_path: f.image_path || null,
    });
    setBusy(false);
    if (!res.ok) setMsg({ ok: false, text: res.text });
  }

  return (
    <form onSubmit={submit} className="card mb-4 space-y-4 border-brand-200">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold">{initial ? "Edit question" : "New question"}</h3>
        <button type="button" onClick={onCancel} aria-label="Close"><X className="h-5 w-5" /></button>
      </div>
      <div>
        <label className="mb-1 block text-sm font-semibold">Question *</label>
        <textarea rows={3} className={inputCls} value={f.question} onChange={set("question")} />
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Diagram or image (optional)</p>
        {f.image_path && (
          <div className="mb-2 flex items-start gap-3">
            <img src={imgUrl(f.image_path)} alt="Question" className="max-h-40 rounded-xl border border-slate-200" />
            <button type="button" onClick={() => setF({ ...f, image_path: "" })} className="text-xs font-semibold text-red-600">Remove image</button>
          </div>
        )}
        <label className="btn-outline inline-flex cursor-pointer !px-3 !py-2 text-xs">
          {imgBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {f.image_path ? "Replace image" : "Upload image"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={imgBusy}
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; pickImage(file); }} />
        </label>
        <p className="mt-1 text-xs text-slate-400">JPG, PNG or WebP, up to 3 MB.</p>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">Options * (tick the correct one)</p>
        {[["A", "a"], ["B", "b"], ["C", "c"], ["D", "d"]].map(([L, k]) => (
          <div key={L} className="flex items-center gap-2">
            <input type="radio" name="correct" checked={f.correct === L} onChange={() => setF({ ...f, correct: L })} aria-label={`Option ${L} is correct`} />
            <span className="w-5 font-bold">{L}</span>
            <input className={inputCls} value={f[k]} onChange={set(k)} />
          </div>
        ))}
      </div>
      <div>
        <label className="mb-1 block text-sm font-semibold">Explanation (shown after the test)</label>
        <textarea rows={2} className={inputCls} value={f.explanation} onChange={set("explanation")} />
      </div>
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60 sm:w-auto">
        {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> Saving…</> : "Save question"}
      </button>
    </form>
  );
}

/* ---------- bulk paste ---------- */
function parseBulk(text) {
  const blocks = text.replace(/\r/g, "").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const good = [];
  const errors = [];
  blocks.forEach((block, i) => {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const opt = {};
    const qlines = [];
    let ans = "";
    let exp = "";
    for (const line of lines) {
      const mAns = line.match(/^answer\s*[:\-]\s*\(?([A-Da-d])\)?\s*$/i);
      const mExp = line.match(/^explanation\s*[:\-]\s*(.+)$/i);
      const mOpt = line.match(/^\(?([A-Da-d])[\).]\s+(.+)$/);
      if (mAns) ans = mAns[1].toUpperCase();
      else if (mExp) exp = mExp[1];
      else if (mOpt && qlines.length > 0) opt[mOpt[1].toUpperCase()] = mOpt[2];
      else if (Object.keys(opt).length === 0) qlines.push(line);
      else if (exp) exp += " " + line;
    }
    const q = qlines.join(" ").trim();
    const n = `Question ${i + 1}`;
    if (q.length < 3 || q.length > 2000) return errors.push(`${n}: the question text is missing or too long.`);
    if (!["A", "B", "C", "D"].every((L) => opt[L] && opt[L].length <= 500)) return errors.push(`${n}: it needs four options A) B) C) D).`);
    if (!ans) return errors.push(`${n}: add a line like "Answer: B".`);
    good.push({ question: q, option_a: opt.A, option_b: opt.B, option_c: opt.C, option_d: opt.D, correct_option: ans, explanation: exp ? exp.slice(0, 2000) : null });
  });
  return { good, errors };
}

function BulkAdd({ onAdd, onCancel }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  async function add() {
    setMsg(null);
    const { good, errors } = parseBulk(text);
    if (errors.length) return setMsg({ ok: false, text: errors.slice(0, 5).join(" ") + (errors.length > 5 ? ` (and ${errors.length - 5} more)` : "") });
    if (good.length === 0) return setMsg({ ok: false, text: "Paste at least one question." });
    if (good.length > 100) return setMsg({ ok: false, text: "Add up to 100 questions at a time." });
    setBusy(true);
    const res = await onAdd(good);
    setBusy(false);
    if (!res.ok) setMsg({ ok: false, text: res.text });
  }

  return (
    <div className="card mb-4 space-y-3 border-brand-200">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold">Add many questions at once</h3>
        <button type="button" onClick={onCancel} aria-label="Close"><X className="h-5 w-5" /></button>
      </div>
      <p className="text-sm text-slate-500">Paste your questions in this format. Leave one empty line between questions. The explanation line is optional.</p>
      <pre className="overflow-x-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-700">{`What is the SI unit of force?
A) Joule
B) Newton
C) Watt
D) Pascal
Answer: B
Explanation: Force is measured in newtons.

A body moves with constant velocity. Its acceleration is
A) Positive
B) Negative
C) Zero
D) Infinite
Answer: C`}</pre>
      <textarea rows={10} className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your questions here" />
      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      <button type="button" onClick={add} disabled={busy} className="btn-primary disabled:opacity-60">
        {busy ? <><Loader2 className="h-5 w-5 animate-spin" /> Adding…</> : "Add these questions"}
      </button>
      <p className="text-xs text-slate-400">Images can be added to a question afterwards, using its Edit button.</p>
    </div>
  );
}

/* ---------- page ---------- */
export default function EditTestPage() {
  const [id, setId] = useState("");
  const [s, setS] = useState({ loading: true, error: "", test: null, batches: [], questions: [], attempts: 0 });
  const [editing, setEditing] = useState(null); // null, "new", or a question id
  const [bulk, setBulk] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = useCallback(async (testId) => {
    const [t, b, q, a] = await Promise.all([
      supabase.from("tests").select("*").eq("id", testId).maybeSingle(),
      supabase.from("batches").select("id,name").order("name"),
      supabase.from("test_questions").select("*").eq("test_id", testId).order("position").order("created_at"),
      supabase.from("test_attempts").select("id", { count: "exact", head: true }).eq("test_id", testId),
    ]);
    if (t.error || b.error || q.error || !t.data) return setS((x) => ({ ...x, loading: false, error: "Could not load this test." }));
    setS({ loading: false, error: "", test: t.data, batches: b.data || [], questions: q.data || [], attempts: a.count || 0 });
  }, []);

  useEffect(() => {
    const tid = new URLSearchParams(window.location.search).get("id") || "";
    if (!/^[0-9a-f-]{36}$/i.test(tid)) { setS((x) => ({ ...x, loading: false, error: "This test link is not valid." })); return; }
    setId(tid);
    load(tid);
  }, [load]);

  async function saveSettings(values) {
    const { error } = await supabase.from("tests").update(values).eq("id", id);
    if (error) return { ok: false, text: "Could not save the settings. Please try again." };
    await load(id);
    return { ok: true, text: "Settings saved." };
  }

  async function saveQuestion(values, qid, oldImage) {
    let error;
    if (qid) {
      ({ error } = await supabase.from("test_questions").update(values).eq("id", qid));
    } else {
      const pos = s.questions.reduce((m, q) => Math.max(m, q.position), 0) + 1;
      ({ error } = await supabase.from("test_questions").insert({ ...values, test_id: id, position: pos }));
    }
    if (error) return { ok: false, text: "Could not save the question. Please try again." };
    if (oldImage && oldImage !== values.image_path) await supabase.storage.from(IMG_BUCKET).remove([oldImage]);
    setEditing(null);
    await load(id);
    return { ok: true };
  }

  async function bulkAdd(list) {
    const start = s.questions.reduce((m, q) => Math.max(m, q.position), 0);
    const rows = list.map((q, i) => ({ ...q, test_id: id, position: start + i + 1 }));
    const { error } = await supabase.from("test_questions").insert(rows);
    if (error) return { ok: false, text: "Could not add the questions. Please check the format and try again." };
    setBulk(false);
    setMsg({ ok: true, text: `${rows.length} questions added.` });
    await load(id);
    return { ok: true };
  }

  async function removeQuestion(q) {
    if (!window.confirm("Delete this question?")) return;
    const { error } = await supabase.from("test_questions").delete().eq("id", q.id);
    if (error) return setMsg({ ok: false, text: "Could not delete the question." });
    if (q.image_path) await supabase.storage.from(IMG_BUCKET).remove([q.image_path]);
    setMsg(null);
    load(id);
  }

  async function move(i, dir) {
    const j = i + dir;
    const list = [...s.questions];
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const jobs = list
      .map((q, idx) => (q.position !== idx + 1 ? supabase.from("test_questions").update({ position: idx + 1 }).eq("id", q.id) : null))
      .filter(Boolean);
    const res = await Promise.all(jobs);
    if (res.some((r) => r.error)) setMsg({ ok: false, text: "Could not reorder the questions." });
    load(id);
  }

  async function togglePublish() {
    setMsg(null);
    if (s.test.is_published) {
      const { error } = await supabase.from("tests").update({ is_published: false }).eq("id", id);
      if (error) return setMsg({ ok: false, text: "Could not unpublish the test." });
    } else {
      const { data, error } = await supabase.rpc("publish_test", { p_test_id: id });
      if (error || !data) return setMsg({ ok: false, text: "Could not publish the test." });
      if (data.status === "no_questions") return setMsg({ ok: false, text: "Add at least one question before publishing." });
      if (data.status !== "ok") return setMsg({ ok: false, text: "Could not publish the test." });
    }
    load(id);
  }

  if (s.loading) return <Loading />;
  if (s.error || !s.test) {
    return (
      <div>
        <Link href="/admin/tests/" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-600"><ArrowLeft className="h-4 w-4" /> All tests</Link>
        <ErrorBox text={s.error || "Test not found."} />
      </div>
    );
  }

  const t = s.test;
  const n = s.questions.length;

  return (
    <div>
      <Link href="/admin/tests/" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-600"><ArrowLeft className="h-4 w-4" /> All tests</Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold">{t.title}</h1>
          <p className="text-sm text-slate-500">{n} question{n === 1 ? "" : "s"} · {n * Number(t.marks_correct)} marks in total · {s.attempts} attempt(s)</p>
          <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${t.is_published ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"}`}>{t.is_published ? "Published" : "Draft"}</span>
        </div>
        <button onClick={togglePublish} className={t.is_published ? "btn-outline" : "btn-primary"}>{t.is_published ? "Unpublish" : "Publish test"}</button>
      </div>

      {msg && <p className={`mb-4 rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}

      {t.is_published && <ClosingPanel test={t} onChanged={() => load(id)} />}

      <details className="card mb-6">
        <summary className="cursor-pointer text-lg font-bold">Test settings</summary>
        <div className="mt-4">
          {s.attempts > 0 && <p className="mb-3 rounded-xl bg-accent-400/20 p-3 text-xs text-navy-900">Students have already taken this test. Changing the marks only affects new attempts. Scores already recorded stay as they are.</p>}
          <TestSettingsForm initial={t} batches={s.batches} submitLabel="Save settings" onSubmit={saveSettings} />
        </div>
      </details>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Questions ({n})</h2>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => { setBulk(true); setEditing(null); }} className="btn-outline !py-2 text-sm"><ListPlus className="h-4 w-4" /> Add many</button>
          <button onClick={() => { setEditing("new"); setBulk(false); }} className="btn-primary !py-2 text-sm"><Plus className="h-4 w-4" /> Add question</button>
        </div>
      </div>

      {bulk && <BulkAdd onAdd={bulkAdd} onCancel={() => setBulk(false)} />}
      {editing === "new" && <QuestionEditor testId={id} initial={null} onSave={(v) => saveQuestion(v, null, null)} onCancel={() => setEditing(null)} />}

      {n === 0 && !bulk && editing !== "new" && <p className="card text-center text-sm text-slate-500">No questions yet. Add one, or paste many at once.</p>}

      <div className="space-y-3">
        {s.questions.map((q, i) =>
          editing === q.id ? (
            <QuestionEditor key={q.id} testId={id} initial={q} onSave={(v) => saveQuestion(v, q.id, q.image_path)} onCancel={() => setEditing(null)} />
          ) : (
            <div key={q.id} className="card !p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="whitespace-pre-wrap break-words font-semibold text-navy-900">{i + 1}. {q.question}</p>
                  {q.image_path && <img src={imgUrl(q.image_path)} alt="Question" className="mt-2 max-h-32 rounded-xl border border-slate-200" />}
                  <ul className="mt-2 space-y-1 text-sm">
                    {[["A", q.option_a], ["B", q.option_b], ["C", q.option_c], ["D", q.option_d]].map(([L, text]) => (
                      <li key={L} className={`break-words rounded-lg px-2 py-1 ${q.correct_option === L ? "bg-green-50 font-semibold text-green-800" : "text-slate-600"}`}>{L}) {text}{q.correct_option === L ? "  ✓" : ""}</li>
                    ))}
                  </ul>
                  {q.explanation && <p className="mt-2 text-xs text-slate-500">Explanation: {q.explanation}</p>}
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button onClick={() => move(i, -1)} disabled={i === 0} className="rounded-lg border border-slate-300 p-1.5 disabled:opacity-30" aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
                  <button onClick={() => move(i, 1)} disabled={i === n - 1} className="rounded-lg border border-slate-300 p-1.5 disabled:opacity-30" aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
                  <button onClick={() => { setEditing(q.id); setBulk(false); }} className="rounded-lg border border-brand-600 p-1.5 text-brand-600" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => removeQuestion(q)} className="rounded-lg border border-red-300 p-1.5 text-red-600" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
  }
