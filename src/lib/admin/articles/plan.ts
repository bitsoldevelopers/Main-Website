import type { SocialPlatform } from "../social/platforms";

/**
 * The planning half of the article autopilot: its settings, which subject and
 * kind of article comes next, the prompts that plan and write it, and the
 * checks an article has to pass before it reaches the blog. No database or
 * network here, so all of it is unit-tested; autopilot.ts does the work.
 *
 * Built at the owner's request on 22 Nov 2026 ("with help of Cloudflare write
 * 10 articles daily for blogs and LinkedIn"). This reverses the 29 Sep 2026
 * decision that AI does not write articles, which the owner took after
 * reading free-tier Gemini drafts.
 */

const DAY_MS = 86_400_000;

// ─── Settings ───────────────────────────────────────────────────────────────

export const PER_DAY_CHOICES = [1, 2, 3, 4, 5, 6, 8, 10, 12] as const;
export const ARTICLE_MODES = ["PUBLISH", "DRAFT"] as const;
export type ArticleMode = (typeof ARTICLE_MODES)[number];
export const SHARE_PLATFORMS = ["LINKEDIN", "FACEBOOK"] as const satisfies readonly SocialPlatform[];

export interface ArticleSettings {
  enabled: boolean;
  perDay: number;
  /** PUBLISH puts each article on the blog at once; DRAFT keeps it for review in Admin → Blog. */
  mode: ArticleMode;
  /** Where each published article is shared. Empty: nowhere. */
  shareTo: SocialPlatform[];
}

/** What the owner asked for: ten a day, on the blog and on LinkedIn. Off until switched on in the panel. */
export const DEFAULT_ARTICLE_SETTINGS: ArticleSettings = {
  enabled: false,
  perDay: 10,
  mode: "PUBLISH",
  shareTo: ["LINKEDIN"],
};

export function parseArticleSettings(raw: unknown): ArticleSettings {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof ArticleSettings, unknown>>;
  const perDay = Number(value.perDay);
  return {
    enabled: value.enabled === true,
    perDay: (PER_DAY_CHOICES as readonly number[]).includes(perDay) ? perDay : DEFAULT_ARTICLE_SETTINGS.perDay,
    mode: value.mode === "DRAFT" ? "DRAFT" : "PUBLISH",
    shareTo: Array.isArray(value.shareTo)
      ? SHARE_PLATFORMS.filter((platform) => (value.shareTo as unknown[]).includes(platform))
      : [...DEFAULT_ARTICLE_SETTINGS.shareTo],
  };
}

/** "every 2 h 24 min" for 10 a day. */
export function everyLabel(perDay: number): string {
  const minutes = Math.round(1440 / perDay);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `every ${rest} min`;
  return rest === 0 ? `every ${hours} h` : `every ${hours} h ${rest} min`;
}

// ─── State ──────────────────────────────────────────────────────────────────

export interface ArticleHistoryEntry {
  slug: string;
  title: string;
  pillar: string;
  format: string;
  audience: string;
  /** The Blog row, for the link to it in the admin. */
  id?: string;
  published: boolean;
  words: number;
  /** Estimated Workers AI neurons the article cost. */
  neurons?: number;
  at: string;
}

export interface ArticleState {
  nextRunAt: string | null;
  lastRunAt: string | null;
  lastResult: { at: string; ok: boolean; message: string } | null;
  /** Runs in a row that produced no article; three switch the autopilot off. */
  failuresInARow: number;
  /** Counts runs, to take the readers in turn. */
  turn: number;
  /** Newest first. */
  history: ArticleHistoryEntry[];
}

export const EMPTY_ARTICLE_STATE: ArticleState = {
  nextRunAt: null,
  lastRunAt: null,
  lastResult: null,
  failuresInARow: 0,
  turn: 0,
  history: [],
};

export const MAX_ARTICLE_HISTORY = 200;
export const ARTICLE_FAILURES_BEFORE_PAUSE = 3;

export function parseArticleState(raw: unknown): ArticleState {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<ArticleState>;
  return {
    nextRunAt: typeof value.nextRunAt === "string" ? value.nextRunAt : null,
    lastRunAt: typeof value.lastRunAt === "string" ? value.lastRunAt : null,
    lastResult: value.lastResult && typeof value.lastResult.message === "string" ? value.lastResult : null,
    failuresInARow: Number.isInteger(value.failuresInARow) ? (value.failuresInARow as number) : 0,
    turn: Number.isInteger(value.turn) ? (value.turn as number) : 0,
    history: Array.isArray(value.history)
      ? value.history.filter((e): e is ArticleHistoryEntry => Boolean(e && typeof e.slug === "string" && typeof e.title === "string"))
      : [],
  };
}

export function articleIntervalMs(perDay: number): number {
  return Math.round(DAY_MS / perDay);
}

export function nextArticleAfter(from: Date, perDay: number): Date {
  return new Date(from.getTime() + articleIntervalMs(perDay));
}

export function isArticleDue(settings: ArticleSettings, state: ArticleState, now: Date): boolean {
  if (!settings.enabled) return false;
  return !state.nextRunAt || new Date(state.nextRunAt).getTime() <= now.getTime();
}

/**
 * When the next article is written after the settings change: right away when
 * the autopilot was just switched on, otherwise one interval after the last.
 */
export function rescheduleArticlesOnSave(before: ArticleSettings, after: ArticleSettings, state: ArticleState, now: Date): string | null {
  if (!after.enabled) return state.nextRunAt;
  if (!before.enabled || !state.lastRunAt) return now.toISOString();
  const next = nextArticleAfter(new Date(state.lastRunAt), after.perDay);
  return (next < now ? now : next).toISOString();
}

export function rememberArticle(history: ArticleHistoryEntry[], entry: ArticleHistoryEntry): ArticleHistoryEntry[] {
  return [entry, ...history].slice(0, MAX_ARTICLE_HISTORY);
}

export function articlesSince(history: ArticleHistoryEntry[], since: Date): ArticleHistoryEntry[] {
  return history.filter((e) => new Date(e.at).getTime() >= since.getTime());
}

// ─── What the next article is about ─────────────────────────────────────────

export interface Pillar {
  key: string;
  /** The subject area, as the AI is told it. */
  subject: string;
  /**
   * Words that mark an existing title as belonging here. Matched at the start
   * of a word ("advertis" matches "advertising"); a trailing space means the
   * whole word ("ai " does not match "aim").
   */
  words: string[];
  /** The service page the article links to. */
  service: string;
}

/** Subject areas, taken least-recent first, each tied to the service it supports. */
export const PILLARS: Pillar[] = [
  { key: "seo", subject: "SEO: getting a business website found on Google", words: ["seo", "google", "rank", "keyword", "backlink", "search"], service: "seo-optimization" },
  { key: "local-seo", subject: "local SEO, Google Maps and the Google Business Profile", words: ["local", "google business", "maps", "near me", "review"], service: "seo-optimization" },
  { key: "social", subject: "social media marketing on Facebook, Instagram and TikTok", words: ["facebook", "instagram", "tiktok", "social media", "reels"], service: "digital-marketing" },
  { key: "ads", subject: "paid advertising with Meta ads and Google Ads", words: ["ads ", "advertis", "ppc", "campaign", "meta "], service: "digital-marketing" },
  { key: "linkedin", subject: "LinkedIn marketing and B2B lead generation", words: ["linkedin", "b2b", "lead"], service: "digital-marketing" },
  { key: "email", subject: "email marketing and newsletters", words: ["email", "newsletter", "inbox"], service: "digital-marketing" },
  { key: "content", subject: "content marketing: blogging, video and copywriting", words: ["content", "blog", "copywrit", "video", "youtube"], service: "content-marketing" },
  { key: "branding", subject: "branding: brand identity, logos and positioning", words: ["brand", "logo", "identity"], service: "branding" },
  { key: "web", subject: "business websites and landing pages that turn visitors into enquiries", words: ["website", "landing page", "web design", "wordpress", "web development"], service: "web-development" },
  { key: "ecommerce", subject: "selling online: online stores, marketplaces and checkout", words: ["ecommerce", "e-commerce", "shopify", "woocommerce", "daraz", "online store", "sell online"], service: "web-development" },
  { key: "apps", subject: "mobile apps for businesses", words: ["app ", "apps ", "mobile", "android", "ios "], service: "mobile-apps" },
  { key: "chatbots", subject: "AI chatbots and WhatsApp automation for sales and customer service", words: ["chatbot", "whatsapp", "customer service", "customer support"], service: "ai-automation" },
  { key: "ai", subject: "AI tools and automation that save a business time", words: ["ai ", "automat", "chatgpt", "artificial intelligence", "workflow"], service: "ai-automation" },
  { key: "industries", subject: "marketing for one kind of business, such as restaurants, clinics, real estate agencies, schools, hotels or retail shops", words: ["restaurant", "clinic", "doctor", "real estate", "school", "hotel", "retail", "salon", "gym"], service: "digital-marketing" },
  { key: "strategy", subject: "marketing strategy, budgets and measuring results for small businesses", words: ["strategy", "budget", "analytics", "roi ", "marketing plan", "measur"], service: "digital-marketing" },
  { key: "clients", subject: "winning clients for a service business: offers, proposals and follow-ups", words: ["client", "freelanc", "proposal", "agency", "sales"], service: "digital-marketing" },
];

export interface Audience {
  key: string;
  /** Who reads it. */
  reader: string;
  /** Where the examples are set. */
  place: string;
}

export const AUDIENCES: Record<string, Audience> = {
  PK: { key: "PK", reader: "owners and managers of small and medium businesses in Pakistan", place: "Pakistan, in cities such as Lahore, Karachi, Islamabad and Faisalabad" },
  UAE: { key: "UAE", reader: "owners and managers of small and medium businesses in the UAE", place: "the UAE, in Dubai, Abu Dhabi and Sharjah" },
  UK: { key: "UK", reader: "owners of small businesses in the UK", place: "UK towns and cities" },
  GLOBAL: { key: "GLOBAL", reader: "owners of small and medium businesses in any country", place: "different countries" },
};

/** Half the articles are for Pakistan, where most of the blog's readers are; the rest for the markets the agency sells to. */
export const AUDIENCE_TURNS = ["PK", "UAE", "PK", "UK", "PK", "GLOBAL"] as const;

/** Kinds of article, taken least-recent first so the blog does not read the same twice in a row. */
export const ARTICLE_FORMATS = {
  guide: "a step-by-step how-to guide: the reader follows the steps and ends up with the job done",
  checklist: "a practical checklist the reader can work through, each item with why it matters and how to do it",
  mistakes: "the most common mistakes, each with what it costs the business and exactly how to fix it",
  comparison: "a fair comparison of two or three options: what each is good at, and when to choose which",
  explainer: "a plain-English explainer for a beginner: what it is, how it works and how to get started",
  playbook: "a playbook for one specific kind of business, from the first step to measuring the results",
} as const;
export type ArticleFormat = keyof typeof ARTICLE_FORMATS;

/** The item whose last use is oldest; ties go to the earlier item in the list. */
function leastRecent<T>(items: readonly T[], lastUse: (item: T) => number): T {
  let best = items[0];
  let bestScore = lastUse(best);
  for (const item of items.slice(1)) {
    const score = lastUse(item);
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return best;
}

/** How long ago (in history positions) something was used: Infinity when never. */
function positionOf(history: ArticleHistoryEntry[], match: (entry: ArticleHistoryEntry) => boolean): number {
  const index = history.findIndex(match);
  return index === -1 ? Infinity : index;
}

export function pickPillar(history: ArticleHistoryEntry[]): Pillar {
  return leastRecent(PILLARS, (pillar) => positionOf(history, (e) => e.pillar === pillar.key));
}

export function pickArticleFormat(history: ArticleHistoryEntry[]): ArticleFormat {
  return leastRecent(Object.keys(ARTICLE_FORMATS) as ArticleFormat[], (format) => positionOf(history, (e) => e.format === format));
}

export function pickAudience(turn: number): Audience {
  const n = AUDIENCE_TURNS.length;
  return AUDIENCES[AUDIENCE_TURNS[((turn % n) + n) % n]];
}

/** Lower case, punctuation as spaces, padded with a space at each end. */
function wordText(text: string): string {
  return ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
}

export function matchesPillar(title: string, pillar: Pillar): boolean {
  const text = wordText(title);
  return pillar.words.some((word) => text.includes(` ${word.toLowerCase()}`));
}

// ─── Topics ─────────────────────────────────────────────────────────────────

/** Unicode hyphens and dashes, which models like ("Step‑by‑Step"), and the no-break space. */
const DASHES = /[‐-―−]/g;

export function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(DASHES, "-")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  if (slug.length <= 75) return slug;
  // Cut at a word, not in the middle of one.
  return slug.slice(0, 76).replace(/-[^-]*$/, "");
}

const SLUG_FILLER = new Set([
  "the", "and", "for", "with", "your", "you", "how", "why", "what", "when", "guide", "best", "top", "tips",
  "complete", "ultimate", "pakistan", "pakistani", "business", "businesses", "small", "step", "steps", "uae",
  "dubai", "uk", "into", "from", "that", "this", "can", "are",
]);

function slugWords(slug: string): Set<string> {
  return new Set(slug.split("-").filter((w) => w.length > 2 && !/^\d+$/.test(w) && !SLUG_FILLER.has(w)));
}

/** Share of meaningful words two slugs have in common, 0 to 1. */
export function slugSimilarity(a: string, b: string): number {
  const wordsA = slugWords(a);
  const wordsB = slugWords(b);
  if (wordsA.size === 0 || wordsB.size === 0) return a === b ? 1 : 0;
  let shared = 0;
  for (const word of wordsA) if (wordsB.has(word)) shared++;
  return shared / (wordsA.size + wordsB.size - shared);
}

/** An idea this close to an existing article is the same article again. */
export const TOO_SIMILAR = 0.6;

export interface TopicBrief {
  pillar: Pillar;
  format: ArticleFormat;
  audience: Audience;
  /** YYYY-MM-DD */
  today: string;
  /** Titles of existing articles in the subject area. */
  covered: string[];
}

const AGENCY = "BITSOL Marketing, a digital marketing and AI automation agency from Pakistan (bitsolmarketing.com) that works with businesses in Pakistan, the UAE, the UK and beyond";

export function buildTopicPrompt(brief: TopicBrief): string {
  const year = brief.today.slice(0, 4);
  return `You plan the blog of ${AGENCY}.

Propose three ideas for the next article.

Subject area: ${brief.pillar.subject}
Readers: ${brief.audience.reader}
Kind of article: ${ARTICLE_FORMATS[brief.format]}
Today's date: ${brief.today}. ${year} is the current year.

Each idea must:
- answer something these readers really type into Google: a specific question or "how to" phrase, not a broad overview
- be narrow enough for one article: one problem, one tool, one platform feature or one kind of business
- stay useful for years: no news, no predictions, no invented trends
- promise no result: no figures such as "30% more sales" and no deadlines such as "in 90 days"
- cover something none of the existing articles listed below already covers, even under another title

Reply with JSON only: an array of three objects, best idea first, in this form:
[{"title": "the article title, 45 to 65 characters, containing the main keyword", "keyword": "the main search phrase, 3 to 7 words", "excerpt": "one or two sentences for the search result, 140 to 160 characters", "tags": ["3 to 5 short tags"], "picture": "one sentence describing a realistic photograph for the top of the article: the people, the place and what they are doing"}]

For the picture, never mention a screen, display, dashboard, sign, poster, document, logo, or any brand, product or app name: the image model draws those as garbled text.

Existing articles in this subject area:
${brief.covered.length > 0 ? brief.covered.map((title) => `- ${title}`).join("\n") : "- none yet"}`;
}

/** Names the image model would paint as lettering on a poster or a screen. */
const BRAND_NAMES =
  /\b(?:Google(?: Search Console| Ads| Maps| Business Profile| Analytics| My Business)?|Search Console|Facebook|Instagram|WhatsApp(?: Business)?|LinkedIn|TikTok|YouTube|Shopify|WooCommerce|WordPress|Daraz|Meta|ChatGPT|Canva|Mailchimp|Excel)\b(?:['’]s)?\s*/g;

/** The scene description without brand names; the image prompt keeps screens turned away. */
export function pictureWithoutNames(picture: string): string {
  return picture.replace(BRAND_NAMES, "").replace(/\s{2,}/g, " ").replace(/\s+([.,;])/g, "$1").trim();
}

export interface Topic {
  title: string;
  slug: string;
  keyword: string;
  excerpt: string;
  tags: string[];
  picture: string;
}

function field(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/**
 * The first usable idea from the planner's answer that is not already on the
 * blog. `taken` holds the slugs of every existing article (drafts included)
 * and the slugs of their titles.
 */
export function readTopics(answer: string, taken: string[], today: string): { ok: true; topic: Topic } | { ok: false; problem: string } {
  const start = answer.indexOf("[");
  const end = answer.lastIndexOf("]");
  if (start === -1 || end < start) return { ok: false, problem: "no JSON list of ideas" };
  let ideas: unknown;
  try {
    ideas = JSON.parse(answer.slice(start, end + 1));
  } catch {
    return { ok: false, problem: "the list of ideas is not valid JSON" };
  }
  if (!Array.isArray(ideas) || ideas.length === 0) return { ok: false, problem: "no ideas" };

  const year = Number(today.slice(0, 4));
  let duplicates = 0;
  let promises = 0;
  for (const idea of ideas as Record<string, unknown>[]) {
    if (!idea || typeof idea !== "object") continue;
    const title = field(idea.title, 120)
      .replace(/^["“]|["”]$/g, "")
      .replace(/[‐‑]/g, "-")
      .replace(/ /g, " ");
    const keyword = field(idea.keyword, 100);
    if (title.length < 20 || title.length > 90 || !keyword) continue;
    // A title dated another year reads as out of date, or as made-up news.
    const years = (title.match(/\b20\d\d\b/g) ?? []).map(Number);
    if (years.some((y) => y !== year && y !== year + 1)) continue;
    // A result in the title is a claim the article then repeats as fact
    // (22 Nov 2026 trial: "...a Blog That Drives 30% More Online Sales").
    const excerpt = field(idea.excerpt, 200);
    if (madeUpFigure(`${title}. ${excerpt}`) || PROMISED_TIME.test(`${title}. ${excerpt}`)) {
      promises++;
      continue;
    }

    const slug = slugify(title);
    if (!slug) continue;
    if (taken.some((existing) => existing === slug || slugSimilarity(existing, slug) >= TOO_SIMILAR)) {
      duplicates++;
      continue;
    }
    const tags = Array.isArray(idea.tags) ? idea.tags.map((t) => field(t, 40)).filter(Boolean).slice(0, 5) : [];
    return {
      ok: true,
      topic: {
        title,
        slug,
        keyword,
        excerpt,
        tags,
        picture: pictureWithoutNames(field(idea.picture, 400)),
      },
    };
  }
  return {
    ok: false,
    problem:
      duplicates > 0
        ? "every idea is already covered by an existing article"
        : promises > 0
          ? "every idea promises a result"
          : "no usable idea",
  };
}

/** "...in 90 days", "within 2 weeks", "overnight": a promised result. */
const PROMISED_TIME = /\b(?:in|within) (?:just |only )?\d+ (?:days?|weeks?|months?)\b|\bovernight\b/i;

// ─── The article ────────────────────────────────────────────────────────────

export interface ArticleLink {
  title: string;
  url: string;
}

export interface ArticleBrief {
  topic: Topic;
  format: ArticleFormat;
  audience: Audience;
  today: string;
  /** The service page that fits the subject. */
  service: ArticleLink;
  contact: string;
  /** Existing articles on nearby subjects. */
  related: ArticleLink[];
}

/** Phrases that make an article read as machine-written. A few are tolerated; more and it is written again. */
export const ARTICLE_CLICHES = [
  "in today's digital",
  "in today's fast-paced",
  "in today's competitive",
  "ever-evolving",
  "digital landscape",
  "game-changer",
  "game changer",
  "delve",
  "unlock the power",
  "unlock the full potential",
  "harness the power",
  "look no further",
  "take your business to the next level",
  "the world of",
  "tapestry",
  "embark on",
];
export const MAX_CLICHES = 3;

export const MIN_ARTICLE_WORDS = 1000;
export const MAX_ARTICLE_WORDS = 3200;

export function buildArticlePrompt(brief: ArticleBrief): string {
  const { topic, audience } = brief;
  const year = brief.today.slice(0, 4);
  const links = [
    `- ${brief.service.title}: ${brief.service.url}`,
    `- Contact BITSOL Marketing: ${brief.contact}`,
    ...brief.related.map((link) => `- ${link.title}: ${link.url}`),
  ];
  return `You are a senior writer at ${AGENCY}. You write the agency's blog.

Write one blog article.

Title: ${topic.title}
Main keyword: ${topic.keyword}
Summary: ${topic.excerpt}
Readers: ${audience.reader}
Kind of article: ${ARTICLE_FORMATS[brief.format]}
Today's date: ${brief.today}. ${year} is the current year.

Make it genuinely useful:
- Teach the reader how to do it, not only why it matters: concrete steps, settings, examples and wording they can copy.
- Use examples from businesses like the reader's, set in ${audience.place}, for example "a bakery could ...". Present them as illustrations, never as real clients, case studies or results.
- Write like an experienced consultant talking to a busy owner: plain, confident English, short paragraphs of two to four sentences, no hype.
- Mention BITSOL Marketing only in the last section, at most twice.

Structure:
1. An opening of two short paragraphs, with no heading: the problem, and what the reader will be able to do after reading. Use the main keyword naturally in the first paragraph.
2. Five to seven sections of 200 to 300 words each. Each has an <h2> heading that says what the section teaches; work the main keyword or a close variant naturally into two of them, never in brackets. Explain each point in full paragraphs: a list or table adds to the explanation, it does not replace it. Use <h3> for steps or sub-points where it helps.
3. At least one list (<ul> or <ol>) and one <table> (a comparison, checklist or plan) where they fit the content.
4. A section <h2>Frequently asked questions</h2> with four questions people really search for, each as an <h3> followed by a <p> answer of two to four sentences.
5. A last section <h2>Conclusion</h2>: sum up in a few sentences, then one sentence inviting the reader to get help, linking to the most relevant page below.

Links: use only these addresses, inside sentences with descriptive anchor text, and never link to any other address or website. Link to the first one once in the body of the article where it fits, to the contact page in the conclusion, and to a related article if one fits.
${links.join("\n")}

Rules:
- 1,400 to 1,900 words in total. Shorter is not acceptable.
- HTML only, with <h2>, <h3>, <p>, <ul>, <ol>, <li>, <strong>, <em>, <table>, <thead>, <tbody>, <tr>, <th>, <td>, <blockquote> and <a href="...">. No <h1> (the page shows the title), no images, no inline styles, no markdown.
- Never invent facts: no statistics, percentages, prices, studies, surveys, quotes, dates of announcements, client names or results. Never write "studies show", "according to" or "research shows". Never promise rankings, sales or other results.
- Never use these worn phrases: ${ARTICLE_CLICHES.join(", ")}.
- Reply with the article's HTML only: start with the first <p> and end with the last closing tag.`;
}

/** Tags kept in an article. Anything else is removed, its text kept. */
const KEPT_TAGS = new Set(["h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "em", "b", "i", "table", "thead", "tbody", "tr", "th", "td", "blockquote", "a", "br"]);
/** Removed together with what is inside them. */
const DROPPED_WITH_CONTENT = /<(script|style|iframe|object|embed|form|svg|noscript|head|title|h1|video|audio|button|select|textarea|canvas)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const VOID_TAGS = /<(img|input|link|meta|base|hr|source|picture|wbr)\b[^>]*\/?>/gi;

/**
 * Makes the model's HTML safe to publish as it is: only plain article tags,
 * no attributes, and links only to the site's own pages. `resolveLink` returns
 * the canonical address of an allowed link, or null; a refused link keeps its
 * text and loses the link, because a made-up address would be a broken link.
 */
export function sanitizeArticleHtml(raw: string, resolveLink: (href: string) => string | null): string {
  let html = raw.trim().replace(/^```(?:html)?\s*/i, "").replace(/\s*```\s*$/, "");
  const body = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(html);
  if (body) html = body[1];
  // Anything before the first tag is the model talking ("Here is the article:").
  const firstTag = html.indexOf("<");
  if (firstTag > 0) html = html.slice(firstTag);

  html = html.replace(/<!--[\s\S]*?-->/g, "").replace(DROPPED_WITH_CONTENT, "").replace(VOID_TAGS, "");

  html = html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi, (_whole, attrs: string, inner: string) => {
    const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    const url = href ? resolveLink((href[1] ?? href[2] ?? href[3] ?? "").replace(/&amp;/g, "&")) : null;
    return url ? `<a href="${url}">${inner}</a>` : inner;
  });

  html = html.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (whole, name: string, attrs: string) => {
    const tag = name.toLowerCase();
    if (!KEPT_TAGS.has(tag)) return "";
    if (whole.startsWith("</")) return `</${tag}>`;
    if (tag === "a") {
      // Only links the pass above rewrote survive; a stray opening tag does not.
      const href = /^\s*href="(https:\/\/[^"]+)"\s*$/.exec(attrs);
      return href && resolveLink(href[1]) === href[1] ? `<a href="${href[1]}">` : "";
    }
    return tag === "br" ? "<br>" : `<${tag}>`;
  });

  return html
    .replace(/<p>\s*<\/p>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function plainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function countArticleWords(html: string): number {
  const words = plainText(html);
  return words ? words.split(" ").length : 0;
}

/** The text of each <h2>, for the post that shares the article. */
export function articleHeadings(html: string): string[] {
  return [...html.matchAll(/<h2>([\s\S]*?)<\/h2>/g)].map((m) => plainText(m[1])).filter(Boolean);
}

/**
 * Claims an unreviewed article cannot back up. The prompt forbids them; an
 * article that has them anyway is written again rather than published.
 */
const PERCENT = String.raw`\d+(?:\.\d+)?\s*(?:%|percent\b|per cent\b)`;
/** Who or what a made-up share is "of": "70% of shoppers". "10% of your budget" is advice, not a statistic. */
const POPULATION =
  "customers|clients|people|users|consumers|shoppers|buyers|businesses|companies|brands|marketers|visitors|searches|searchers|owners|subscribers|respondents|readers|traffic|leads|orders|enquiries|inquiries|emails";
const STATISTIC = new RegExp(
  [
    String.raw`\b${PERCENT}\s+(?:more|higher|increase|increases|boost|growth|lift|uplift|fewer|less|lower|drop|faster|better|cheaper)\b`,
    String.raw`\b${PERCENT}\s+of\s+(?:(?:all|the|your|their|our|online|local|mobile|small|new)\s+)*(?:${POPULATION})\b`,
    String.raw`\bby\s+(?:(?:up\s+to|over|nearly|almost|around|about|roughly)\s+)?${PERCENT}`,
    String.raw`\bup\s+to\s+${PERCENT}`,
    String.raw`\b\d+(?:\.\d+)?x\s+(?:more|faster|higher|better|cheaper)\b`,
    String.raw`\btwice\s+as\s+(?:many|much|likely)\b`,
  ].join("|"),
  "i"
);

/**
 * The first claim that puts a number on results ("30% more sales", "lift
 * sales by 25%", "70% of shoppers"). An example offer ("10% off", "earn 5%
 * back") or advice ("10% of your budget") is allowed: refusing every
 * percentage cost two rewrites of a loyalty-app article in the trial.
 */
export function madeUpFigure(text: string): string | null {
  return STATISTIC.exec(text)?.[0].trim() ?? null;
}
// "According to" alone is ordinary English ("adjust bids according to results").
const MADE_UP_SOURCE = /\b(?:according to (?:a |the |recent |new |one )*(?:study|studies|survey|surveys|report|reports|research|data|statistics|experts)|studies (?:show|suggest|have shown|found)|a (?:recent )?(?:study|survey|report) (?:by|from|found|shows|showed)|research (?:shows|suggests|has shown|found)|surveys? (?:show|found|suggests?)|statistics (?:show|suggest))\b/i;
const AI_SELF = /\bas an ai\b|\bi am an ai\b|\blanguage model\b/i;
const MARKDOWN = /```|\*\*[^*\n]+\*\*|(?:^|\n)\s*#{1,4}\s/;
/** An answer cut off at the token limit ends inside a block. */
const CLOSED_AT_END = /<\/(?:p|ul|ol|table|blockquote|h3|li)>\s*$/;

export function clicheCount(text: string): number {
  const lower = text.toLowerCase();
  return ARTICLE_CLICHES.reduce((sum, phrase) => sum + lower.split(phrase).length - 1, 0);
}

/** The cleaned article, or why it cannot be published. */
export function readArticle(
  raw: string,
  resolveLink: (href: string) => string | null
): { ok: true; html: string; words: number } | { ok: false; problem: string } {
  if (MARKDOWN.test(raw.replace(/^```(?:html)?|```\s*$/gi, ""))) return { ok: false, problem: "written in markdown, not HTML" };
  const html = sanitizeArticleHtml(raw, resolveLink);
  if (!/<p>/.test(html)) return { ok: false, problem: "not HTML" };

  const text = plainText(html);
  const words = text ? text.split(" ").length : 0;
  if (words < MIN_ARTICLE_WORDS) return { ok: false, problem: `too short (${words} words)` };
  if (words > MAX_ARTICLE_WORDS) return { ok: false, problem: `too long (${words} words)` };
  const sections = (html.match(/<h2>/g) ?? []).length;
  if (sections < 4) return { ok: false, problem: `only ${sections} sections` };
  if (!/<h2>[^<]*(?:frequently asked|faq)/i.test(html)) return { ok: false, problem: "no FAQ section" };
  if (!CLOSED_AT_END.test(html)) return { ok: false, problem: "it stops mid-way" };
  if (!/<a href="/.test(html)) return { ok: false, problem: "no link to the site's own pages" };

  const figure = madeUpFigure(text);
  if (figure) return { ok: false, problem: `puts a figure on results ("${figure}")` };
  const source = MADE_UP_SOURCE.exec(text);
  if (source) return { ok: false, problem: `cites a source it cannot name ("${source[0]}")` };
  if (AI_SELF.test(text)) return { ok: false, problem: "talks about being an AI" };
  const cliches = clicheCount(text);
  if (cliches > MAX_CLICHES) return { ok: false, problem: `${cliches} worn phrases` };

  return { ok: true, html, words };
}

/**
 * Words in an article that can carry the link to a service page, most
 * specific first. The writer is asked for that link but often leaves it out
 * (22 Nov 2026 trial), so the first natural mention is linked instead.
 */
export const SERVICE_ANCHORS: Record<string, string[]> = {
  "seo-optimization": ["SEO services", "search engine optimisation", "search engine optimization", "local SEO", "SEO"],
  "digital-marketing": ["digital marketing", "social media marketing", "email marketing", "online marketing", "paid ads", "online advertising", "marketing strategy"],
  "content-marketing": ["content marketing", "content strategy", "content plan", "blog posts", "content"],
  branding: ["brand identity", "branding", "brand"],
  "web-development": ["web development", "website development", "landing page", "online store", "website"],
  "mobile-apps": ["mobile app development", "mobile app", "app development"],
  "ai-automation": ["AI automation", "AI chatbot", "chatbot", "automation"],
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Links the first mention of the service in the article's body to its page,
 * unless the article already links there. Text in headings, table headers,
 * existing links and the opening paragraph is left alone.
 */
export function linkServiceOnce(html: string, url: string, phrases: string[]): string {
  if (html.includes(`href="${url}"`)) return html;
  const parts = html.split(/(<[^>]+>)/);
  // Which text parts may take a link.
  const eligible: boolean[] = [];
  let blocked = 0;
  let paragraphs = 0;
  for (const part of parts) {
    const tag = /^<(\/?)(a|h2|h3|h4|th|p)\b/i.exec(part);
    if (tag) {
      const name = tag[2].toLowerCase();
      if (name === "p") {
        if (!tag[1]) paragraphs++;
      } else {
        blocked += tag[1] ? -1 : 1;
      }
      eligible.push(false);
    } else {
      eligible.push(!part.startsWith("<") && blocked === 0 && paragraphs >= 2);
    }
  }
  for (const phrase of phrases) {
    const pattern = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "i");
    for (let i = 0; i < parts.length; i++) {
      if (!eligible[i]) continue;
      const match = pattern.exec(parts[i]);
      if (!match) continue;
      parts[i] = `${parts[i].slice(0, match.index)}<a href="${url}">${match[0]}</a>${parts[i].slice(match.index + match[0].length)}`;
      return parts.join("");
    }
  }
  return html;
}

/**
 * The function that decides which links an article may keep: pages of this
 * site only, from the list given, returned in one canonical form.
 */
export function linkResolver(siteUrl: string, paths: Iterable<string>): (href: string) => string | null {
  const site = new URL(siteUrl);
  const host = site.hostname.replace(/^www\./, "");
  const allowed = new Set([...paths].map((path) => path.replace(/\/+$/, "") || "/"));
  return (href) => {
    let url: URL;
    try {
      url = new URL(href.trim(), `${site.origin}/`);
    } catch {
      return null;
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.hostname.replace(/^www\./, "") !== host) return null;
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (!allowed.has(path)) return null;
    return path === "/" ? site.origin : `${site.origin}${path}`;
  };
}
