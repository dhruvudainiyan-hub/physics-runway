"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, FileText, Presentation, FileQuestion, FileCheck, Video, ChevronLeft, ChevronRight, ExternalLink, Lock, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { Loading, ErrorBox } from "@/components/DashUI";
import { freeCategories, youtubeId, isFreeSample, PRICE_PER_FILE } from "@/lib/freeResources";
import { setNext } from "@/lib/nextRedirect";

const items = [
  { kind: "notes", col: "notes_path", label: "Notes", Icon: FileText },
  { kind: "ppt", col: "ppt_path", label: "PPT", Icon: Presentation },
  { kind: "questions", col: "questions_path", label: "Chapter Questions", Icon: FileQuestion },
  { kind: "answers", col: "answers_path", label: "Answers", Icon: FileCheck },
];

export default function ChapterResources({ category, chapter }) {
  const router = useRouter();
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const cat = freeCategories.find((c) => c.slug === category);
  const index = cat.chapters.findIndex((c) => c.slug === chapter);
  const prev = cat.chapters[index - 1];
  const next = cat.chapters[index + 1];

  const [s, setS] = useState({ loading: true, error: "", row: null });
  const [unlocks, setUnlocks] = useState([]);
  const [busyKind, setBusyKind] = useState("");
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("free_resources").select("*").eq("category", category).eq("chapter_slug", chapter).maybeSingle();
      setS({ loading: false, error: error ? "Could not load this chapter. Please try again." : "", row: data });
    })();
  }, [category, chapter]);

  const loadUnlocks = useCallback(async () => {
    if (!user) { setUnlocks([]); return; }
    const { data } = await supabase.from("resource_unlocks").select("category,chapter_slug,kind,source");
    setUnlocks(data || []);
  }, [user]);

  useEffect(() => { loadUnlocks(); }, [loadUnlocks]);

  const row = s.row;
  const vid = row?.video_url ? youtubeId(row.video_url) : "";
  const isUnlocked = (kind) => unlocks.some((u) => u.category === category && u.chapter_slug === chapter && u.kind === kind);
  const here = `/free-resources/${category}/${chapter}/`;

  function goLogin() {
    setNext(here);
    router.push("/login/");
  }

  async function download(kind) {
    setMsg(null);
    setBusyKind(kind);
    const { data, error } = await supabase.rpc("unlock_resource", { p_category: category, p_chapter: chapter, p_kind: kind });
    if (error || !data) { setBusyKind(""); return setMsg({ ok: false, text: "Could not start the download. Please try again." }); }
    if (data.status === "login_required") { setBusyKind(""); return goLogin(); }
    if (data.status === "payment_required") {
      setBusyKind("");
      return setMsg({ ok: false, text: `This file costs ₹${PRICE_PER_FILE}. Online payment is opening soon.` });
    }
    if (data.status !== "ok" || !data.path) { setBusyKind(""); return setMsg({ ok: false, text: "This file is not available right now." }); }

    const signed = await supabase.storage.from("free-resources").createSignedUrl(data.path, 60, { download: true });
    setBusyKind("");
    if (signed.error || !signed.data?.signedUrl) return setMsg({ ok: false, text: "Could not open the file. Please try again." });
    await loadUnlocks();
    window.location.href = signed.data.signedUrl;
  }

  if (s.loading) return <Loading />;

  return (
    <div className="space-y-6">
      {s.error && <ErrorBox text={s.error} />}

      <div className="card">
        <h2 className="flex items-center gap-2 text-xl font-bold"><Video className="h-5 w-5 text-brand-600" /> Video lesson</h2>
        {row?.video_url ? (
          <div className="mt-4">
            {vid && (
              <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
                <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${vid}`} title="Chapter video"
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
              </div>
            )}
            <a href={row.video_url} target="_blank" rel="noreferrer" className="btn-outline mt-3 !py-2 text-sm"><ExternalLink className="h-4 w-4" /> Open video link</a>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500">The video for this chapter is coming soon.</p>
        )}
      </div>

      <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4 text-sm text-navy-900">
        {!user ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p><b>Log in with your mobile number to download.</b> The Chapter 1 Notes of every category are free. All other files cost ₹{PRICE_PER_FILE} each.</p>
            <button onClick={goLogin} className="btn-primary !px-4 !py-2 text-sm">Log in</button>
          </div>
        ) : isAdmin ? (
          <p>Admin view: all downloads are open.</p>
        ) : (
          <p>The Chapter 1 Notes of every category are free. All other files cost ₹{PRICE_PER_FILE} each (online payment opening soon).</p>
        )}
      </div>

      {msg && <p className={`rounded-lg p-3 text-sm ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {items.map(({ kind, col, label, Icon }) => {
          const has = row?.[col];
          const free = isFreeSample(category, chapter, kind);
          const unlocked = isUnlocked(kind);
          const canGet = isAdmin || unlocked || free;
          return (
            <div key={kind} className="card flex items-center justify-between gap-3 !p-4">
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-brand-50 p-2.5 text-brand-600"><Icon className="h-5 w-5" /></span>
                <div>
                  <p className="font-semibold text-navy-900">{label}</p>
                  {has && (free
                    ? <p className="text-[11px] font-bold text-green-700">FREE</p>
                    : unlocked && !isAdmin
                      ? <p className="text-[11px] font-semibold text-green-700">Unlocked</p>
                      : <p className="text-[11px] font-semibold text-slate-500">₹{PRICE_PER_FILE}</p>)}
                </div>
              </div>
              {!has ? (
                <span className="text-xs font-semibold text-slate-400">Coming soon</span>
              ) : !user ? (
                <button onClick={goLogin} className="btn-outline !px-4 !py-2 text-sm"><Lock className="h-4 w-4" /> Login</button>
              ) : canGet ? (
                <button onClick={() => download(kind)} disabled={busyKind === kind} className="btn-primary !px-4 !py-2 text-sm disabled:opacity-60">
                  {busyKind === kind ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download
                </button>
              ) : (
                <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">₹{PRICE_PER_FILE} · soon</span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3">
        {prev ? <Link href={`/free-resources/${category}/${prev.slug}/`} className="btn-outline !px-4 !py-2 text-sm"><ChevronLeft className="h-4 w-4" /> Previous</Link> : <span />}
        {next ? <Link href={`/free-resources/${category}/${next.slug}/`} className="btn-outline !px-4 !py-2 text-sm">Next <ChevronRight className="h-4 w-4" /></Link> : <span />}
      </div>
    </div>
  );
}
