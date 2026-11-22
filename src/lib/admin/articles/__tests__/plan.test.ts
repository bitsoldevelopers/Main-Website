import { describe, expect, it } from "vitest";
import {
  AUDIENCE_TURNS,
  DEFAULT_ARTICLE_SETTINGS,
  EMPTY_ARTICLE_STATE,
  MAX_ARTICLE_HISTORY,
  PILLARS,
  SERVICE_ANCHORS,
  articleHeadings,
  articleIntervalMs,
  articlesSince,
  buildArticlePrompt,
  buildTopicPrompt,
  everyLabel,
  isArticleDue,
  linkResolver,
  linkServiceOnce,
  madeUpFigure,
  matchesPillar,
  parseArticleSettings,
  parseArticleState,
  pickArticleFormat,
  pickAudience,
  pickPillar,
  pictureWithoutNames,
  readArticle,
  readTopics,
  rememberArticle,
  rescheduleArticlesOnSave,
  sanitizeArticleHtml,
  slugSimilarity,
  slugify,
  type ArticleHistoryEntry,
} from "../plan";

const SITE = "https://bitsolmarketing.com";
const resolve = linkResolver(SITE, ["/contact", "/services/seo-optimization", "/blog/old-post"]);
const at = "2026-11-22T10:00:00.000Z";
const entry = (e: Partial<ArticleHistoryEntry>): ArticleHistoryEntry => ({
  slug: "x",
  title: "X",
  pillar: "seo",
  format: "guide",
  audience: "PK",
  published: true,
  words: 1400,
  at,
  ...e,
});

describe("settings", () => {
  it("default to ten a day, published and shared on LinkedIn, but off", () => {
    expect(parseArticleSettings(null)).toEqual(DEFAULT_ARTICLE_SETTINGS);
    expect(DEFAULT_ARTICLE_SETTINGS).toEqual({ enabled: false, perDay: 10, mode: "PUBLISH", shareTo: ["LINKEDIN"] });
  });

  it("keep valid values and drop unknown ones", () => {
    expect(parseArticleSettings({ enabled: true, perDay: 4, mode: "DRAFT", shareTo: ["FACEBOOK", "TWITTER"] })).toEqual({
      enabled: true,
      perDay: 4,
      mode: "DRAFT",
      shareTo: ["FACEBOOK"],
    });
    expect(parseArticleSettings({ perDay: 7, mode: "SOMETHING" })).toMatchObject({ perDay: 10, mode: "PUBLISH" });
  });

  it("keep an empty share list empty", () => {
    expect(parseArticleSettings({ shareTo: [] }).shareTo).toEqual([]);
  });
});

describe("schedule", () => {
  it("spreads the articles evenly over the day", () => {
    expect(articleIntervalMs(10)).toBe(144 * 60_000);
    expect(everyLabel(10)).toBe("every 2 h 24 min");
    expect(everyLabel(12)).toBe("every 2 h");
    expect(everyLabel(1)).toBe("every 24 h");
  });

  it("is due only when on and the time has come", () => {
    const on = { ...DEFAULT_ARTICLE_SETTINGS, enabled: true };
    const now = new Date(at);
    expect(isArticleDue(DEFAULT_ARTICLE_SETTINGS, EMPTY_ARTICLE_STATE, now)).toBe(false);
    expect(isArticleDue(on, EMPTY_ARTICLE_STATE, now)).toBe(true);
    expect(isArticleDue(on, { ...EMPTY_ARTICLE_STATE, nextRunAt: "2026-11-22T11:00:00.000Z" }, now)).toBe(false);
    expect(isArticleDue(on, { ...EMPTY_ARTICLE_STATE, nextRunAt: "2026-11-22T09:59:00.000Z" }, now)).toBe(true);
  });

  it("starts at once when switched on, and keeps the rhythm when the count changes", () => {
    const off = DEFAULT_ARTICLE_SETTINGS;
    const on = { ...off, enabled: true };
    const now = new Date(at);
    const state = { ...EMPTY_ARTICLE_STATE, lastRunAt: "2026-11-22T09:00:00.000Z", nextRunAt: "2026-11-22T11:24:00.000Z" };
    expect(rescheduleArticlesOnSave(off, on, state, now)).toBe(at);
    expect(rescheduleArticlesOnSave(on, { ...on, perDay: 2 }, state, now)).toBe("2026-11-22T21:00:00.000Z");
    expect(rescheduleArticlesOnSave(on, { ...on, perDay: 12 }, state, now)).toBe("2026-11-22T11:00:00.000Z");
    expect(rescheduleArticlesOnSave(on, off, state, now)).toBe(state.nextRunAt);
  });

  it("keeps a bounded history and counts the last day", () => {
    let history: ArticleHistoryEntry[] = [];
    for (let i = 0; i < MAX_ARTICLE_HISTORY + 5; i++) history = rememberArticle(history, entry({ slug: `a-${i}` }));
    expect(history).toHaveLength(MAX_ARTICLE_HISTORY);
    expect(history[0].slug).toBe(`a-${MAX_ARTICLE_HISTORY + 4}`);
    const old = entry({ at: "2026-11-20T10:00:00.000Z" });
    expect(articlesSince([entry({}), old], new Date("2026-11-21T10:00:00.000Z"))).toHaveLength(1);
  });

  it("reads a damaged state as empty", () => {
    expect(parseArticleState("nonsense")).toEqual(EMPTY_ARTICLE_STATE);
    expect(parseArticleState({ history: [{ slug: 1 }, entry({})] }).history).toHaveLength(1);
  });
});

describe("what comes next", () => {
  it("takes the subject area used longest ago", () => {
    expect(pickPillar([])).toBe(PILLARS[0]);
    const all = PILLARS.map((p, i) => entry({ pillar: p.key, at: `2026-11-${String(22 - (i % 20)).padStart(2, "0")}T00:00:00.000Z` }));
    // Newest first: the last one in the list was used longest ago.
    expect(pickPillar(all).key).toBe(PILLARS[PILLARS.length - 1].key);
    expect(pickPillar([entry({ pillar: PILLARS[0].key })]).key).toBe(PILLARS[1].key);
  });

  it("varies the kind of article", () => {
    expect(pickArticleFormat([])).toBe("guide");
    expect(pickArticleFormat([entry({ format: "guide" })])).toBe("checklist");
  });

  it("gives half the articles to Pakistan and takes the others in turn", () => {
    const readers = AUDIENCE_TURNS.map((_, turn) => pickAudience(turn).key);
    expect(readers.filter((r) => r === "PK")).toHaveLength(3);
    expect(new Set(readers)).toEqual(new Set(["PK", "UAE", "UK", "GLOBAL"]));
    expect(pickAudience(AUDIENCE_TURNS.length).key).toBe(pickAudience(0).key);
  });

  it("matches titles to subject areas at the start of words", () => {
    const pillar = (key: string) => PILLARS.find((p) => p.key === key)!;
    expect(matchesPillar("How to Rank a Clinic on Google Maps", pillar("local-seo"))).toBe(true);
    expect(matchesPillar("AI Tools That Save a Shop Time", pillar("ai"))).toBe(true);
    expect(matchesPillar("Aim Higher With Your Offers", pillar("ai"))).toBe(false);
    expect(matchesPillar("Advertising on a Small Budget", pillar("ads"))).toBe(true);
  });
});

describe("prompts", () => {
  const pillar = PILLARS[0];
  it("tell the planner what exists and today's year", () => {
    const prompt = buildTopicPrompt({ pillar, format: "guide", audience: pickAudience(0), today: "2026-11-22", covered: ["How to Rank on Google"] });
    expect(prompt).toContain("2026 is the current year");
    expect(prompt).toContain("- How to Rank on Google");
    expect(prompt).toContain(pillar.subject);
  });

  it("give the writer only real addresses", () => {
    const prompt = buildArticlePrompt({
      topic: { title: "T", slug: "t", keyword: "k", excerpt: "e", tags: [], picture: "" },
      format: "mistakes",
      audience: pickAudience(1),
      today: "2026-11-22",
      service: { title: "SEO Services services", url: `${SITE}/services/seo-optimization` },
      contact: `${SITE}/contact`,
      related: [{ title: "Old post", url: `${SITE}/blog/old-post` }],
    });
    expect(prompt).toContain(`${SITE}/services/seo-optimization`);
    expect(prompt).toContain(`- Old post: ${SITE}/blog/old-post`);
    expect(prompt).toContain("the UAE");
    expect(prompt).toContain("Never invent facts");
  });
});

describe("topics", () => {
  const idea = (title: string) => ({
    title,
    keyword: "google reviews dental clinic",
    excerpt: "A short summary.",
    tags: ["Local SEO", "Reviews", 3],
    picture: "A dentist talks to a patient at the front desk.",
  });

  it("reads the first fresh idea", () => {
    const answer = `Here you go:\n\`\`\`json\n${JSON.stringify([idea("How to Get More Google Reviews for a Dental Clinic")])}\n\`\`\``;
    const read = readTopics(answer, [], "2026-11-22");
    expect(read).toMatchObject({ ok: true, topic: { slug: "how-to-get-more-google-reviews-for-a-dental-clinic", tags: ["Local SEO", "Reviews"] } });
  });

  it("skips an idea the blog already has, even under another title", () => {
    const answer = JSON.stringify([idea("How to Get More Google Reviews for a Dental Clinic"), idea("WhatsApp Booking Replies for a Busy Salon")]);
    const read = readTopics(answer, ["google-reviews-dental-clinic-guide"], "2026-11-22");
    expect(read).toMatchObject({ ok: true, topic: { title: "WhatsApp Booking Replies for a Busy Salon" } });
    expect(readTopics(JSON.stringify([idea("How to Get More Google Reviews for a Dental Clinic")]), ["get-more-google-reviews-dental-clinic"], "2026-11-22")).toEqual({
      ok: false,
      problem: "every idea is already covered by an existing article",
    });
  });

  it("skips an idea that promises a result", () => {
    const answer = JSON.stringify([
      idea("How a Boutique Blog Drives 30% More Online Sales"),
      idea("Build a Clothing Store Blog That Sells in 90 Days"),
      idea("A 30-Day Blog Content Plan for a Clothing Boutique"),
    ]);
    expect(readTopics(answer, [], "2026-11-22")).toMatchObject({ ok: true, topic: { title: "A 30-Day Blog Content Plan for a Clothing Boutique" } });
    expect(readTopics(JSON.stringify([idea("How a Boutique Blog Drives 30% More Online Sales")]), [], "2026-11-22")).toEqual({
      ok: false,
      problem: "every idea promises a result",
    });
  });

  it("skips a title dated another year", () => {
    const read = readTopics(JSON.stringify([idea("Best Instagram Reel Ideas for Cafes in 2024"), idea("Instagram Reel Ideas for Cafes in 2026")]), [], "2026-11-22");
    expect(read).toMatchObject({ ok: true, topic: { title: "Instagram Reel Ideas for Cafes in 2026" } });
  });

  it("says what is wrong with an unusable answer", () => {
    expect(readTopics("no ideas today", [], "2026-11-22")).toEqual({ ok: false, problem: "no JSON list of ideas" });
    expect(readTopics("[{broken", [], "2026-11-22")).toMatchObject({ ok: false });
  });
});

describe("slugs", () => {
  it("are short and clean", () => {
    expect(slugify("SEO & Ads: What's Best for a Shop?")).toBe("seo-and-ads-whats-best-for-a-shop");
    const long = slugify("How to Write Google Business Profile Posts That Bring Calls for Plumbers and Electricians in Lahore");
    expect(long.length).toBeLessThanOrEqual(76);
    expect(long.endsWith("-")).toBe(false);
  });

  it("treat Unicode hyphens as hyphens", () => {
    expect(slugify("Step‑by‑Step Guide to Google Reviews")).toBe("step-by-step-guide-to-google-reviews");
    const read = readTopics(JSON.stringify([{ title: "Step‑by‑Step Guide to Google Reviews", keyword: "google reviews" }]), [], "2026-11-22");
    expect(read).toMatchObject({ ok: true, topic: { title: "Step-by-Step Guide to Google Reviews" } });
  });

  it("compare by meaningful words", () => {
    expect(slugSimilarity("how-to-rank-on-google-maps", "rank-on-google-maps-guide")).toBe(1);
    expect(slugSimilarity("whatsapp-chatbot-for-salons", "facebook-ads-budget")).toBe(0);
  });
});

describe("sanitizing", () => {
  it("keeps plain article tags and removes everything else", () => {
    const html = sanitizeArticleHtml(
      'Sure! Here is the article:\n<h1>Title</h1><div class="x"><p style="color:red" onclick="x()">Hi <strong>there</strong><img src="a.jpg"></p></div><script>alert(1)</script><table border="1"><tr><td>a</td></tr></table>',
      resolve
    );
    expect(html).toBe("<p>Hi <strong>there</strong></p><table><tr><td>a</td></tr></table>");
  });

  it("keeps links to the site's own pages and unwraps the rest", () => {
    const html = sanitizeArticleHtml(
      '<p><a href="/contact">talk to us</a>, <a href="https://www.bitsolmarketing.com/services/seo-optimization/">SEO</a>, <a href="https://example.com/study">a study</a>, <a href="https://bitsolmarketing.com/blog/made-up">made up</a>, <a href="javascript:alert(1)">x</a></p>',
      resolve
    );
    expect(html).toBe(
      `<p><a href="${SITE}/contact">talk to us</a>, <a href="${SITE}/services/seo-optimization">SEO</a>, a study, made up, x</p>`
    );
  });

  it("takes brand names out of the picture, which the image model would letter", () => {
    expect(pictureWithoutNames("A shop owner checks the Google Search Console dashboard on a laptop.")).toBe(
      "A shop owner checks the dashboard on a laptop."
    );
    expect(pictureWithoutNames("Two staff plan Instagram's posts in a cafe.")).toBe("Two staff plan posts in a cafe.");
    expect(pictureWithoutNames("An accountant reviews Metadata.")).toBe("An accountant reviews Metadata.");
  });

  it("links the first mention of the service in the body, once", () => {
    const url = `${SITE}/services/digital-marketing`;
    const phrases = SERVICE_ANCHORS["digital-marketing"];
    const html =
      "<p>Email marketing is cheap.</p><p>Plan it well.</p><h2>Email marketing basics</h2><p>Good <a href=\"x\">email marketing</a> starts with a list. Then email marketing grows it.</p>";
    expect(linkServiceOnce(html, url, phrases)).toBe(
      `<p>Email marketing is cheap.</p><p>Plan it well.</p><h2>Email marketing basics</h2><p>Good <a href="x">email marketing</a> starts with a list. Then <a href="${url}">email marketing</a> grows it.</p>`
    );
    const linked = `<p>a</p><p>See <a href="${url}">our services</a> and email marketing.</p>`;
    expect(linkServiceOnce(linked, url, phrases)).toBe(linked);
    expect(linkServiceOnce("<p>a</p><p>Nothing to link here.</p>", url, phrases)).toBe("<p>a</p><p>Nothing to link here.</p>");
  });

  it("lists the section headings", () => {
    expect(articleHeadings("<h2>One</h2><p>a</p><h2>Two <em>b</em></h2>")).toEqual(["One", "Two b"]);
  });
});

describe("the article check", () => {
  const sentence = "Write down what each customer asks before they buy, then answer it on the page where they ask it. ";
  const paragraph = `<p>${sentence.repeat(6).trim()}</p>`;
  const section = (heading: string) => `<h2>${heading}</h2>${paragraph}${paragraph}`;
  const article = (extra = "", tail = "") =>
    [
      `<p>Opening with <a href="${SITE}/contact">a link</a>. ${extra}</p>`,
      section("Start with the questions"),
      section("Answer them on the page"),
      section("Check what works"),
      section("Keep it up to date"),
      `<h2>Frequently asked questions</h2><h3>How long does it take?</h3>${paragraph}`,
      `<h2>Conclusion</h2>${paragraph}`,
      tail,
    ].join("\n");

  it("accepts a good article and counts its words", () => {
    const read = readArticle(article(), resolve);
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.words).toBeGreaterThan(1000);
  });

  it("refuses an article that is too short", () => {
    expect(readArticle(`<h2>A</h2><p>Short.</p>`, resolve)).toMatchObject({ ok: false, problem: expect.stringContaining("too short") });
  });

  it("refuses one without a FAQ, or cut off mid-way", () => {
    expect(readArticle(article().replace("Frequently asked questions", "More"), resolve)).toEqual({ ok: false, problem: "no FAQ section" });
    expect(readArticle(`${article()}<p>And then the model ran out of`, resolve)).toEqual({ ok: false, problem: "it stops mid-way" });
  });

  it("refuses one that links nowhere on the site", () => {
    expect(readArticle(article().replace(`<a href="${SITE}/contact">a link</a>`, "no link"), resolve)).toEqual({
      ok: false,
      problem: "no link to the site's own pages",
    });
  });

  it("refuses invented figures and sources, but not ordinary English", () => {
    expect(readArticle(article("Reviews lift sales by 30%."), resolve)).toMatchObject({ ok: false, problem: expect.stringContaining("figure") });
    expect(readArticle(article("Studies show that owners who reply win."), resolve)).toMatchObject({ ok: false, problem: expect.stringContaining("source") });
    expect(readArticle(article("According to a recent survey, most shops forget."), resolve)).toMatchObject({ ok: false });
    expect(readArticle(article("Adjust the budget according to what the reports show you."), resolve).ok).toBe(true);
  });

  it("tells an offer or advice from a statistic", () => {
    expect(madeUpFigure("Send a code for 10% off the first order, in 100% cotton bags.")).toBeNull();
    expect(madeUpFigure("A 15 percent discount works, and members earn 5 % back in points.")).toBeNull();
    expect(madeUpFigure("Set aside 10% of your monthly budget for tests.")).toBeNull();
    expect(madeUpFigure("Welcome emails get 50% higher open rates.")).toBe("50% higher");
    expect(madeUpFigure("About 70 % of local shoppers search first.")).toBe("70 % of local shoppers");
    expect(madeUpFigure("It can lift sales by up to 25 percent.")).toBe("by up to 25 percent");
    expect(madeUpFigure("Save up to 40% on fees.")).toBe("up to 40%");
    expect(madeUpFigure("Video posts reach 3x more people.")).toBe("3x more");
    expect(readArticle(article("Offer 10% off to new subscribers."), resolve).ok).toBe(true);
  });

  it("refuses markdown and too many worn phrases", () => {
    expect(readArticle(`## Heading\n${article()}`, resolve)).toEqual({ ok: false, problem: "written in markdown, not HTML" });
    const worn = "In today's digital world, delve into the digital landscape: it is a game-changer.";
    expect(readArticle(article(worn), resolve)).toMatchObject({ ok: false, problem: "4 worn phrases" });
  });
});
