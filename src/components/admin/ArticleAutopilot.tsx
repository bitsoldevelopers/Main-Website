"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import { CheckCircle2, ExternalLink, FilePen, Loader2, Rocket, XCircle } from "lucide-react";
import { saveArticleAutopilot, writeArticleNow, type ArticleSaveState, type ArticleStart } from "@/app/admin/actions-articles";
import { PER_DAY_CHOICES, SHARE_PLATFORMS, everyLabel, type ArticleMode, type ArticleSettings } from "@/lib/admin/articles/plan";
import { cn } from "@/lib/utils";
import { FormError, KeyValue, Pill, btn, selectClass } from "./ui";
import { SubmitButton } from "./SubmitButton";

const checkboxClass = "h-4 w-4 accent-cyan-600";
const legendClass = "mb-1.5 block text-xs font-bold uppercase tracking-widest text-slate-500";
const PLATFORM_LABEL = { LINKEDIN: "LinkedIn", FACEBOOK: "Facebook" } as const;
/** How often the panel reloads while an article is being written, and for how long at most. */
const POLL_MS = 8_000;
const POLL_LIMIT_MS = 15 * 60_000;
/** The free Workers AI allowance a day. */
const FREE_NEURONS = 10_000;

export interface RecentArticle {
  key: string;
  title: string;
  href: string;
  published: boolean;
  words: number;
  at: string;
}

export function ArticleAutopilot({
  settings,
  nextRun,
  lastResult,
  running,
  recent,
  lastDay,
  drafts,
  connected,
  aiReady,
}: {
  settings: ArticleSettings;
  /** Already formatted for Pakistan time; null when nothing is scheduled. */
  nextRun: string | null;
  lastResult: { at: string; atMs: number; ok: boolean; message: string } | null;
  running: boolean;
  recent: RecentArticle[];
  lastDay: { count: number; neurons: number };
  drafts: number;
  connected: Record<(typeof SHARE_PLATFORMS)[number], number>;
  aiReady: boolean;
}) {
  const router = useRouter();
  const [saved, formAction] = useActionState<ArticleSaveState, FormData>(saveArticleAutopilot, null);
  const [starting, startTransition] = useTransition();
  const [start, setStart] = useState<ArticleStart | null>(null);

  // After "write one now", reload the panel until the run's result is in.
  const startedMs = start?.ok && start.startedAt ? Date.parse(start.startedAt) : null;
  const finished = startedMs !== null && !running && lastResult !== null && lastResult.atMs >= startedMs;
  const polling = running || (startedMs !== null && !finished);
  useEffect(() => {
    if (!polling) return;
    const began = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - began > POLL_LIMIT_MS) window.clearInterval(timer);
      else router.refresh();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [polling, router]);

  function writeNow(mode: ArticleMode) {
    if (mode === "PUBLISH" && !window.confirm("Write an article and publish it on the blog now? It goes public as soon as it is written.")) return;
    setStart(null);
    startTransition(async () => setStart(await writeArticleNow(mode)));
  }

  return (
    <div className="space-y-6">
      <KeyValue
        items={[
          {
            label: "Status",
            value: settings.enabled ? (
              <span className="font-semibold text-emerald-700">
                On: {settings.perDay} a day, one {everyLabel(settings.perDay)},{" "}
                {settings.mode === "PUBLISH" ? "published straight away" : "kept as drafts"}
              </span>
            ) : (
              <span className="text-slate-600">Off</span>
            ),
          },
          { label: "Next article", value: running ? "Being written now…" : settings.enabled && nextRun ? nextRun : "—" },
          {
            label: "Last article",
            value: lastResult ? (
              <span className={cn("block", lastResult.ok ? "text-slate-700" : "text-red-600")}>
                <span className="font-semibold">{lastResult.at}</span> · {lastResult.message}
              </span>
            ) : (
              "None yet"
            ),
          },
          {
            label: "Last 24 hours",
            value: (
              <span>
                {lastDay.count} article{lastDay.count === 1 ? "" : "s"}, about {lastDay.neurons.toLocaleString("en-US")} of the{" "}
                {FREE_NEURONS.toLocaleString("en-US")} free Cloudflare neurons a day
                {drafts > 0 && (
                  <>
                    {" · "}
                    <Link href="/admin/blog" className="font-semibold text-cyan-700 hover:underline">
                      {drafts} draft{drafts === 1 ? "" : "s"} waiting in Blog
                    </Link>
                  </>
                )}
              </span>
            ),
          },
        ]}
      />

      <form action={formAction} className="space-y-4">
        <FormError message={saved?.error} />
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <input type="checkbox" name="enabled" defaultChecked={settings.enabled} className={checkboxClass} />
          Write blog articles automatically
        </label>

        <div className="grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)]">
          <label className="block">
            <span className={legendClass}>How many</span>
            <select name="perDay" defaultValue={settings.perDay} className={selectClass}>
              {PER_DAY_CHOICES.map((n) => (
                <option key={n} value={n}>
                  {n} a day (one {everyLabel(n)})
                </option>
              ))}
            </select>
          </label>

          <fieldset>
            <legend className={legendClass}>When one is written</legend>
            <div className="space-y-2 pt-1.5">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="radio" name="mode" value="PUBLISH" defaultChecked={settings.mode === "PUBLISH"} className={checkboxClass} />
                Publish it on the blog straight away
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="radio" name="mode" value="DRAFT" defaultChecked={settings.mode === "DRAFT"} className={checkboxClass} />
                Save it as a draft for me to read and publish under Blog
              </label>
            </div>
          </fieldset>
        </div>

        <fieldset>
          <legend className={legendClass}>Share each published article on</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1.5">
            {SHARE_PLATFORMS.map((platform) => (
              <label key={platform} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" name="shareTo" value={platform} defaultChecked={settings.shareTo.includes(platform)} className={checkboxClass} />
                {PLATFORM_LABEL[platform]}
                {connected[platform] === 0 && <span className="text-xs text-amber-700">(not connected yet)</span>}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            The post is about 150 words with the article&apos;s image and link. Drafts are not shared: once you publish one, share it from Write a post
            below, or let the social autopilot pick it up.
          </p>
        </fieldset>

        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Google demotes sites that publish many AI articles nobody has checked, and AdSense can refuse low-value pages. Read what goes out, at least for the
          first days; drafts let you check each article before it is public.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton pendingText="Saving…">Save</SubmitButton>
          {saved?.ok && <p className="text-sm text-emerald-700">{saved.message}</p>}
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
        <button type="button" onClick={() => writeNow("DRAFT")} disabled={!aiReady || starting || polling} className={btn.secondary}>
          <FilePen className="h-4 w-4" />
          Write one draft now
        </button>
        <button type="button" onClick={() => writeNow("PUBLISH")} disabled={!aiReady || starting || polling} className={btn.secondary}>
          <Rocket className="h-4 w-4" />
          Write and publish one now
        </button>
        <p className="text-xs text-slate-500">Either takes one to three minutes and uses about 500 neurons.</p>
      </div>

      {(polling || starting) && (
        <p className="flex items-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-800">
          <Loader2 className="h-4 w-4 animate-spin" />
          Writing an article… This panel updates by itself when it is done.
        </p>
      )}
      {start && !start.ok && <FormError message={start.message} />}
      {finished && lastResult && (
        <p
          className={cn(
            "flex items-start gap-2 rounded-xl border px-4 py-3 text-sm",
            lastResult.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
          )}
        >
          {lastResult.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
          {lastResult.message}
        </p>
      )}

      {recent.length > 0 && (
        <div>
          <p className={legendClass}>Latest articles</p>
          <ul className="divide-y divide-slate-100">
            {recent.map((article) => (
              <li key={article.key} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <a
                  href={article.href}
                  target={article.published ? "_blank" : undefined}
                  rel={article.published ? "noopener noreferrer" : undefined}
                  className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-900 hover:text-cyan-700"
                >
                  <span className="truncate">{article.title}</span>
                  {article.published && <ExternalLink className="h-3 w-3 shrink-0" />}
                </a>
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  {article.words.toLocaleString("en-US")} words · {article.at}
                  {article.published ? <Pill tone="green">Published</Pill> : <Pill tone="amber">Draft</Pill>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
