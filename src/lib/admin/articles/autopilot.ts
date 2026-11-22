import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/seo";
import { services } from "@/lib/services";
import { storeBlogImage } from "@/lib/blog-images";
import { logActivity } from "../activity";
import { publishToAccount, type PublishOutcome } from "../social/accounts";
import { POST_FORMATS, buildAutopilotPrompt, readAutopilotAnswer, type PostBrief, type PostFormat } from "../social/autopilot-plan";
import {
  CLOUDFLARE_ARTICLE_MODELS,
  CLOUDFLARE_WRITER_MODELS,
  IMAGE_NEURONS,
  cloudflareCredentials,
  drawImage,
  estimateNeurons,
} from "../social/cloudflare";
import { getSocialConfig, type SocialConfig } from "../social/config";
import { isCopyWriterConfigured, writeText, type WriteOptions } from "../social/copy";
import { buildImagePrompt, toPostJpeg } from "../social/image";
import { PLATFORM_INFO, type PostInput, type SocialPlatform } from "../social/platforms";
import {
  ARTICLE_FAILURES_BEFORE_PAUSE,
  DEFAULT_ARTICLE_SETTINGS,
  SERVICE_ANCHORS,
  EMPTY_ARTICLE_STATE,
  articleHeadings,
  articlesSince,
  buildArticlePrompt,
  buildTopicPrompt,
  isArticleDue,
  linkResolver,
  linkServiceOnce,
  matchesPillar,
  nextArticleAfter,
  parseArticleSettings,
  parseArticleState,
  pickArticleFormat,
  pickAudience,
  pickPillar,
  readArticle,
  readTopics,
  rememberArticle,
  rescheduleArticlesOnSave,
  slugSimilarity,
  slugify,
  type ArticleFormat,
  type ArticleHistoryEntry,
  type ArticleLink,
  type ArticleMode,
  type ArticleSettings,
  type ArticleState,
  type Audience,
  type Pillar,
  type Topic,
} from "./plan";

/**
 * The article autopilot: on a fixed interval (ten a day by default) it picks a
 * subject, has Cloudflare Workers AI plan and write an article, draws its hero
 * image, puts it on the blog (or keeps it as a draft for review), and shares
 * it on the connected LinkedIn (and, if chosen, Facebook) accounts.
 *
 * It runs from the automation scheduler's once-a-minute pass
 * (lib/automation/worker.ts), in the background, because an article takes one
 * to three minutes and the pass must keep sending emails meanwhile. Settings
 * and progress are SiteSetting rows, so it needed no database change; a third
 * row is the lock that stops two passes writing the same slot.
 */

const SETTINGS_KEY = "articleAutopilot.settings";
const STATE_KEY = "articleAutopilot.state";
const LOCK_KEY = "articleAutopilot.lock";
/** An article takes a few minutes at most; a lock this old was left by a crash or a restart. */
const LOCK_STALE_MS = 20 * 60_000;
export const ARTICLE_ACTOR = "Article autopilot";
const AUTHOR = "BITSOL Marketing";

const TOPIC_TIMEOUT = 90_000;
/** Per model. GPT-OSS writes a 1,500-word article in about a minute, but can take longer when busy. */
const ARTICLE_TIMEOUT = 240_000;
const SHARE_TIMEOUT = 75_000;
/** Cloudflare refused for too many requests (or the day's free allowance): try again in an hour. */
const BUSY_RETRY_MS = 60 * 60_000;

const COVERED_IN_PROMPT = 60;
const RELATED_LINKS = 3;
const HERO = { width: 1200, height: 630 };

/** The site's own pages an article may link to, besides the services and the published articles. */
const SITE_PAGES = [
  "/contact",
  "/about",
  "/pricing",
  "/portfolio",
  "/services",
  "/ai-solutions",
  "/blog",
  "/digital-marketing-agency-lahore",
  "/digital-marketing-agency-karachi",
  "/digital-marketing-agency-islamabad",
];

// ─── Settings and state ─────────────────────────────────────────────────────

function parseJson(value: string | undefined): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export async function getArticleAutopilot(): Promise<{ settings: ArticleSettings; state: ArticleState }> {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: [SETTINGS_KEY, STATE_KEY] } } });
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  return {
    settings: byKey.has(SETTINGS_KEY) ? parseArticleSettings(parseJson(byKey.get(SETTINGS_KEY))) : DEFAULT_ARTICLE_SETTINGS,
    state: byKey.has(STATE_KEY) ? parseArticleState(parseJson(byKey.get(STATE_KEY))) : EMPTY_ARTICLE_STATE,
  };
}

function upsertJson(key: string, data: unknown) {
  const value = JSON.stringify(data);
  return prisma.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

export async function saveArticleAutopilotSettings(next: ArticleSettings): Promise<void> {
  const { settings: before, state } = await getArticleAutopilot();
  const nextRunAt = rescheduleArticlesOnSave(before, next, state, new Date());
  await prisma.$transaction([upsertJson(SETTINGS_KEY, next), upsertJson(STATE_KEY, { ...state, nextRunAt })]);
}

async function acquireLock(retry = true): Promise<boolean> {
  try {
    await prisma.siteSetting.create({ data: { key: LOCK_KEY, value: String(Date.now()) } });
    return true;
  } catch {
    const row = await prisma.siteSetting.findUnique({ where: { key: LOCK_KEY } });
    if (retry && row && Date.now() - Number(row.value) > LOCK_STALE_MS) {
      // Remove only the stale lock that was read, never one taken since.
      const removed = await prisma.siteSetting.deleteMany({ where: { key: LOCK_KEY, value: row.value } });
      if (removed.count === 1) return acquireLock(false);
    }
    return false;
  }
}

async function releaseLock(): Promise<void> {
  await prisma.siteSetting.deleteMany({ where: { key: LOCK_KEY } }).catch(() => undefined);
}

/** Whether an article is being written right now (by any process). */
export async function isArticleRunning(): Promise<boolean> {
  const row = await prisma.siteSetting.findUnique({ where: { key: LOCK_KEY } });
  return Boolean(row && Date.now() - Number(row.value) <= LOCK_STALE_MS);
}

// ─── Writing an article ─────────────────────────────────────────────────────

export interface ExistingPost {
  slug: string;
  title: string;
  published: boolean;
}

/** Every article on the blog, drafts too, newest first: what a new one must not repeat. */
export function loadExistingPosts(): Promise<ExistingPost[]> {
  return prisma.blog.findMany({
    select: { slug: true, title: true, published: true },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
}

export interface PreparedArticle {
  topic: Topic;
  pillar: Pillar;
  format: ArticleFormat;
  audience: Audience;
  html: string;
  words: number;
  /** Which AI model wrote it. */
  writer: string;
  /** The hero image, 1200×630 JPEG, when one could be made. */
  hero?: Buffer;
  /** Why there is no hero image. */
  imageNote?: string;
}

/** The articles on nearby subjects to link to: the most alike first. */
function relatedArticles(existing: ExistingPost[], pillar: Pillar, topic: Topic): ArticleLink[] {
  return existing
    .filter((post) => post.published && post.slug !== topic.slug && matchesPillar(post.title, pillar))
    .map((post, index) => ({ post, index, score: slugSimilarity(post.slug, topic.slug) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, RELATED_LINKS)
    .map(({ post }) => ({ title: post.title, url: `${SITE_URL}/blog/${post.slug}` }));
}

/** Told the tokens of every AI answer (for the cost) and why any answer was refused. */
export type ArticleHooks = Pick<WriteOptions, "onUsage" | "onFailure">;

/**
 * Plans and writes the next article and draws its image. Saves and publishes
 * nothing. Only Cloudflare writes it: the owner asked for Cloudflare, and on
 * 29 Sep 2026 rejected the articles Gemini wrote.
 */
export async function prepareArticle(
  state: ArticleState,
  config: SocialConfig,
  existing: ExistingPost[],
  hooks: ArticleHooks = {},
  now = new Date()
): Promise<PreparedArticle> {
  const pillar = pickPillar(state.history);
  const format = pickArticleFormat(state.history);
  const audience = pickAudience(state.turn);
  const today = now.toISOString().slice(0, 10);

  const taken = existing.flatMap((post) => [post.slug, slugify(post.title)]);
  const covered = existing.filter((post) => matchesPillar(post.title, pillar)).slice(0, COVERED_IN_PROMPT).map((post) => post.title);

  const planned = await writeText(
    buildTopicPrompt({ pillar, format, audience, today, covered }),
    config,
    (answer) => {
      const read = readTopics(answer, taken, today);
      return read.ok ? null : read.problem;
    },
    { cloudflareModels: CLOUDFLARE_WRITER_MODELS, timeoutMs: TOPIC_TIMEOUT, cloudflareOnly: true, ...hooks }
  );
  const ideas = readTopics(planned.text, taken, today);
  if (!ideas.ok) throw new Error(`The article could not be planned: ${ideas.problem}`);
  const { topic } = ideas;

  const service = services.find((s) => s.slug === pillar.service) ?? services[0];
  const serviceUrl = `${SITE_URL}/services/${service.slug}`;
  const resolveLink = linkResolver(SITE_URL, [
    ...SITE_PAGES,
    ...services.map((s) => `/services/${s.slug}`),
    ...existing.filter((post) => post.published).map((post) => `/blog/${post.slug}`),
  ]);

  const written = await writeText(
    buildArticlePrompt({
      topic,
      format,
      audience,
      today,
      service: { title: `${service.title} services`, url: serviceUrl },
      contact: `${SITE_URL}/contact`,
      related: relatedArticles(existing, pillar, topic),
    }),
    config,
    (answer) => {
      const read = readArticle(answer, resolveLink);
      return read.ok ? null : read.problem;
    },
    { cloudflareModels: CLOUDFLARE_ARTICLE_MODELS, timeoutMs: ARTICLE_TIMEOUT, cloudflareOnly: true, ...hooks }
  );
  const article = readArticle(written.text, resolveLink);
  if (!article.ok) throw new Error(`The AI's article was unusable: ${article.problem}`);

  const prepared: PreparedArticle = {
    topic,
    pillar,
    format,
    audience,
    html: linkServiceOnce(article.html, serviceUrl, SERVICE_ANCHORS[service.slug] ?? []),
    words: article.words,
    writer: written.source,
  };

  const credentials = cloudflareCredentials(config);
  if (!credentials) {
    prepared.imageNote = "no Cloudflare token is set";
  } else {
    try {
      const scene = topic.picture || `A business owner in a bright modern office working on ${topic.keyword}`;
      // Screens and papers facing the camera come out covered in garbled lettering.
      const raw = await drawImage(
        credentials,
        buildImagePrompt(`${scene.replace(/[.\s]*$/, "")}. Wide landscape shot; any screen or paper faces away from the camera`)
      );
      prepared.hero = await sharp(raw, { failOn: "error" })
        .resize(HERO.width, HERO.height, { fit: "cover", position: "attention" })
        .jpeg({ quality: 90, mozjpeg: true })
        .toBuffer();
    } catch (err) {
      // The article is still worth publishing without its picture.
      prepared.imageNote = `it could not be made: ${err instanceof Error ? err.message : err}`;
    }
  }
  return prepared;
}

/** Saves the article. Two attempts, in case another article took the address a moment ago. */
async function savePost(prepared: PreparedArticle, image: string | null, published: boolean) {
  const { topic } = prepared;
  const data = {
    title: topic.title,
    content: prepared.html,
    author: AUTHOR,
    image,
    excerpt: topic.excerpt || null,
    metaDescription: topic.excerpt || null,
    tags: topic.tags,
    published,
  };
  for (const slug of [topic.slug, `${topic.slug}-${Date.now().toString(36).slice(-4)}`]) {
    try {
      return await prisma.blog.create({ data: { ...data, slug }, select: { id: true, slug: true } });
    } catch (err) {
      const duplicate = typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
      if (!duplicate) throw err;
    }
  }
  throw new Error("An article with this address already exists.");
}

const SHARE_FORMATS = Object.keys(POST_FORMATS) as PostFormat[];

function accountList(outcomes: PublishOutcome[]): string {
  return outcomes.map((o) => `${PLATFORM_INFO[o.platform].label} (${o.accountName})`).join(", ");
}

/** The LinkedIn/Facebook post that announces an article: the social autopilot's prompt and checks. */
export async function writeSharePost(
  prepared: PreparedArticle,
  turn: number,
  config: SocialConfig,
  onUsage?: WriteOptions["onUsage"]
): Promise<string> {
  const { topic } = prepared;
  const brief: PostBrief = {
    source: "ARTICLE",
    format: SHARE_FORMATS[((turn % SHARE_FORMATS.length) + SHARE_FORMATS.length) % SHARE_FORMATS.length],
    subject: topic.title,
    background: `${topic.excerpt} The article covers: ${articleHeadings(prepared.html).join("; ")}.`,
    instruction: "It promotes the blog article below, which was just published: share its most useful idea so the reader wants the full article.",
    hasLink: true,
  };
  const written = await writeText(
    buildAutopilotPrompt(brief),
    config,
    (answer) => {
      const read = readAutopilotAnswer(answer, "ARTICLE");
      return read.ok ? null : read.problem;
    },
    { cloudflareModels: CLOUDFLARE_WRITER_MODELS, timeoutMs: SHARE_TIMEOUT, onUsage }
  );
  const read = readAutopilotAnswer(written.text, "ARTICLE");
  if (!read.ok) throw new Error(read.problem);
  return read.post;
}

/** Writes a post about the published article and puts it on every chosen, connected account. */
async function shareArticle(
  prepared: PreparedArticle,
  slug: string,
  image: string | null,
  platforms: SocialPlatform[],
  turn: number,
  config: SocialConfig,
  onUsage: WriteOptions["onUsage"]
): Promise<string> {
  const now = new Date();
  const accounts = (
    await prisma.socialAccount.findMany({
      where: { platform: { in: platforms } },
      select: { id: true, expiresAt: true },
      orderBy: [{ platform: "asc" }, { name: "asc" }],
    })
  ).filter((account) => !account.expiresAt || account.expiresAt > now);
  const names = platforms.map((p) => PLATFORM_INFO[p].label).join(" or ");
  if (accounts.length === 0) return `Not shared: no ${names} account is connected, or its connection has expired.`;

  let text: string;
  try {
    text = await writeSharePost(prepared, turn, config, onUsage);
  } catch (err) {
    return `Not shared: the post could not be written (${err instanceof Error ? err.message : err}).`;
  }

  const { topic } = prepared;
  const post: PostInput = {
    text,
    link: `${SITE_URL}/blog/${slug}`,
    linkTitle: topic.title,
    linkDescription: topic.excerpt || undefined,
    linkImage: image ?? undefined,
    image: prepared.hero ? { jpeg: await toPostJpeg(prepared.hero), alt: topic.picture || topic.title } : undefined,
  };
  const outcomes: PublishOutcome[] = [];
  for (const account of accounts) outcomes.push(await publishToAccount(account.id, post, ARTICLE_ACTOR));

  const shared = outcomes.filter((o) => o.ok);
  const failed = outcomes.filter((o) => !o.ok);
  return [
    shared.length > 0 ? `Shared on ${accountList(shared)}.` : "",
    failed.length > 0 ? `Sharing failed on ${failed.map((o) => `${accountList([o])}: ${o.error}`).join(" · ")}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

// ─── Running ────────────────────────────────────────────────────────────────

export interface ArticleRun {
  ok: boolean;
  /** Nothing was attempted: not due, or another pass holds the lock. */
  skipped?: boolean;
  message: string;
}

/**
 * Writes one article and saves it: published (and shared) or kept as a draft.
 * "schedule" only acts when one is due and the autopilot is on; "manual" (the
 * buttons on the Social page) always does, and `mode` overrides the setting.
 */
export async function runArticleAutopilot(trigger: "schedule" | "manual", mode?: ArticleMode): Promise<ArticleRun> {
  if (!(await acquireLock())) return { ok: false, skipped: true, message: "An article is being written right now. Try again when it is done." };

  try {
    const { settings, state } = await getArticleAutopilot();
    const now = new Date();
    if (trigger === "schedule" && !isArticleDue(settings, state, now)) return { ok: true, skipped: true, message: "Not due." };
    const publish = (mode ?? settings.mode) === "PUBLISH";

    // Claim the slot before the slow part, so a crash halfway cannot write it twice.
    const claimed: ArticleState = { ...state, nextRunAt: nextArticleAfter(now, settings.perDay).toISOString() };
    await upsertJson(STATE_KEY, claimed);

    const finish = async (result: { ok: boolean; message: string; failed: boolean; entry?: ArticleHistoryEntry; retryAt?: Date }): Promise<ArticleRun> => {
      const failuresInARow = result.failed ? claimed.failuresInARow + 1 : result.ok ? 0 : claimed.failuresInARow;
      const pause = settings.enabled && failuresInARow >= ARTICLE_FAILURES_BEFORE_PAUSE;
      const message = pause
        ? `Switched off after ${failuresInARow} failed articles in a row. Fix the problem, then switch it on again. Last error: ${result.message}`
        : result.message;
      // A refusal for too many requests is tried again sooner than the next slot.
      const retry = result.retryAt?.toISOString();
      const next: ArticleState = {
        ...claimed,
        nextRunAt: retry && claimed.nextRunAt && retry < claimed.nextRunAt ? retry : claimed.nextRunAt,
        lastRunAt: now.toISOString(),
        lastResult: { at: now.toISOString(), ok: result.ok, message: message.slice(0, 1000) },
        failuresInARow,
        turn: result.entry || result.failed ? claimed.turn + 1 : claimed.turn,
        history: result.entry ? rememberArticle(claimed.history, result.entry) : claimed.history,
      };
      await prisma.$transaction([
        upsertJson(STATE_KEY, next),
        ...(pause ? [upsertJson(SETTINGS_KEY, { ...settings, enabled: false })] : []),
      ]);
      void logActivity({
        actor: ARTICLE_ACTOR,
        action: pause
          ? "blog.autopilot_paused"
          : !result.ok
            ? "blog.autopilot_failed"
            : result.entry?.published
              ? "blog.autopilot_published"
              : "blog.autopilot_drafted",
        entity: "blog",
        entityId: result.entry?.id ?? null,
        detail: message.slice(0, 500),
      });
      return { ok: result.ok, message };
    };

    const config = await getSocialConfig();
    if (!isCopyWriterConfigured(config)) {
      return finish({ ok: false, failed: false, message: "No AI key is set. Enter the Cloudflare token and Account ID under AI writer on the Social page." });
    }

    let neurons = 0;
    const onUsage: WriteOptions["onUsage"] = (usage) => {
      neurons += estimateNeurons(usage.model, usage.input, usage.output);
    };
    const refused: string[] = [];
    const onFailure: WriteOptions["onFailure"] = (failure) => {
      refused.push(failure.problem);
    };

    let prepared: PreparedArticle;
    try {
      prepared = await prepareArticle(claimed, config, await loadExistingPosts(), { onUsage, onFailure }, now);
    } catch (err) {
      const message = err instanceof Error ? err.message : "The article could not be written.";
      if (/HTTP 429/.test(message)) {
        return finish({
          ok: false,
          failed: false,
          retryAt: new Date(now.getTime() + BUSY_RETRY_MS),
          message: `Cloudflare is refusing requests for now: too many at once, or today's free allowance is used up (it resets at 5 AM Pakistan time). Trying again in an hour. ${message}`,
        });
      }
      return finish({ ok: false, failed: true, message });
    }
    if (prepared.hero) neurons += IMAGE_NEURONS;

    let image: string | null = null;
    let imageNote = prepared.imageNote;
    if (prepared.hero) {
      try {
        image = (await storeBlogImage(prepared.hero, prepared.topic.slug)).url;
      } catch (err) {
        imageNote = `it could not be stored: ${err instanceof Error ? err.message : err}`;
      }
    }

    let saved: { id: string; slug: string };
    try {
      saved = await savePost(prepared, image, publish);
    } catch (err) {
      return finish({ ok: false, failed: true, message: `The article was written but could not be saved: ${err instanceof Error ? err.message : err}` });
    }

    const shareNote =
      publish && settings.shareTo.length > 0
        ? await shareArticle(prepared, saved.slug, image, settings.shareTo, claimed.turn, config, onUsage)
        : "";

    const what = `“${prepared.topic.title}” (${prepared.words.toLocaleString("en-US")} words, ${prepared.writer}, about ${Math.round(neurons)} neurons)`;
    const message = [
      publish ? `Published ${what} at /blog/${saved.slug}.` : `Saved ${what} as a draft. Review and publish it under Blog.`,
      refused.length > 0 ? `${refused.length} earlier AI answer${refused.length === 1 ? " was" : "s were"} refused: ${refused.join("; ")}.` : "",
      imageNote ? `No hero image: ${imageNote}.` : "",
      shareNote,
    ]
      .filter(Boolean)
      .join(" ");

    return finish({
      ok: true,
      failed: false,
      message,
      entry: {
        slug: saved.slug,
        title: prepared.topic.title,
        pillar: prepared.pillar.key,
        format: prepared.format,
        audience: prepared.audience.key,
        id: saved.id,
        published: publish,
        words: prepared.words,
        neurons: Math.round(neurons),
        at: now.toISOString(),
      },
    });
  } finally {
    await releaseLock();
  }
}

// ─── Running in the background ──────────────────────────────────────────────

const inFlight = globalThis as unknown as { __bitsolArticleRun?: Promise<void> | null };

/** Starts a run without waiting for it. Null when this process is already writing one. */
function startInBackground(run: () => Promise<ArticleRun>): Promise<void> | null {
  if (inFlight.__bitsolArticleRun) return null;
  const promise = run()
    .then((result) => {
      if (!result.skipped) console.info(`[articles] ${result.message}`);
    })
    .catch((err) => {
      console.warn("[articles] run failed:", err instanceof Error ? err.message : err);
    })
    .finally(() => {
      inFlight.__bitsolArticleRun = null;
    });
  inFlight.__bitsolArticleRun = promise;
  return promise;
}

/** Called from the automation scheduler's pass: starts the next article when one is due. */
export async function startArticleAutopilotIfDue(): Promise<string | null> {
  if (inFlight.__bitsolArticleRun) return null;
  const { settings, state } = await getArticleAutopilot();
  if (!isArticleDue(settings, state, new Date())) return null;
  return startInBackground(() => runArticleAutopilot("schedule")) ? "Writing the next blog article in the background." : null;
}

/** For the "write one now" buttons: the running promise, or null when one is already being written here. */
export function startArticleNow(mode: ArticleMode): Promise<void> | null {
  return startInBackground(() => runArticleAutopilot("manual", mode));
}

// ─── For the Social page ────────────────────────────────────────────────────

const RECENT_IN_PANEL = 8;

export async function getArticlePanel() {
  const [{ settings, state }, running, drafts] = await Promise.all([
    getArticleAutopilot(),
    isArticleRunning(),
    prisma.blog.count({ where: { published: false } }),
  ]);
  const lastDay = articlesSince(state.history, new Date(Date.now() - 86_400_000));

  // As they are now: a draft may have been published since, or deleted.
  const latest = state.history.filter((e) => e.id).slice(0, RECENT_IN_PANEL);
  const rows = await prisma.blog.findMany({
    where: { id: { in: latest.map((e) => e.id as string) } },
    select: { id: true, slug: true, title: true, published: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const recent = latest.flatMap((entry) => {
    const row = byId.get(entry.id as string);
    return row ? [{ id: row.id, slug: row.slug, title: row.title, published: row.published, words: entry.words, at: entry.at }] : [];
  });

  return {
    settings,
    state,
    running,
    drafts,
    recent,
    lastDay: { count: lastDay.length, neurons: lastDay.reduce((sum, e) => sum + (e.neurons ?? 0), 0) },
  };
}
