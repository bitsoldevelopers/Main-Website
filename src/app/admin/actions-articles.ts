"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { actorLabel, requireAdminAction } from "@/lib/admin/auth";
import { logActivity } from "@/lib/admin/activity";
import { rateLimit } from "@/lib/rate-limit";
import { PLATFORM_INFO } from "@/lib/admin/social/platforms";
import { getArticleAutopilot, isArticleRunning, saveArticleAutopilotSettings, startArticleNow } from "@/lib/admin/articles/autopilot";
import { everyLabel, parseArticleSettings, type ArticleMode } from "@/lib/admin/articles/plan";

/** Writes from Admin → Social → Daily articles: the settings, and the "write one now" buttons. */

export type ArticleSaveState = { ok: boolean; error?: string; message?: string } | null;

export async function saveArticleAutopilot(_prev: ArticleSaveState, formData: FormData): Promise<ArticleSaveState> {
  const session = await requireAdminAction("social.manage");
  const settings = parseArticleSettings({
    enabled: formData.get("enabled") === "on",
    perDay: Number(formData.get("perDay")),
    mode: formData.get("mode"),
    shareTo: formData.getAll("shareTo"),
  });

  try {
    const { settings: before } = await getArticleAutopilot();
    await saveArticleAutopilotSettings(settings);
    void logActivity({
      actor: actorLabel(session),
      action: settings.enabled === before.enabled ? "blog.autopilot_saved" : settings.enabled ? "blog.autopilot_on" : "blog.autopilot_off",
      entity: "blog",
      detail: [
        settings.enabled ? "On" : "Off",
        `${settings.perDay} a day`,
        settings.mode === "PUBLISH" ? "published at once" : "kept as drafts",
        settings.shareTo.length > 0 ? `shared on ${settings.shareTo.map((p) => PLATFORM_INFO[p].label).join(" + ")}` : "not shared",
      ].join(", "),
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "The settings could not be saved" };
  }
  revalidatePath("/admin/social");
  return {
    ok: true,
    message: settings.enabled
      ? `Saved. ${settings.perDay} article${settings.perDay === 1 ? "" : "s"} a day, one ${everyLabel(settings.perDay)}; the first is started within a minute or two.`
      : "Saved. Daily articles are off.",
  };
}

export type ArticleStart = { ok: boolean; message: string; startedAt?: string };

/** Writes one article now, in the background, whether or not the autopilot is on. */
export async function writeArticleNow(mode: ArticleMode): Promise<ArticleStart> {
  const session = await requireAdminAction("social.manage");
  if (mode !== "PUBLISH" && mode !== "DRAFT") return { ok: false, message: "Unknown choice." };
  if (!rateLimit(`article-now:${session.sub}`, 3, 10 * 60_000)) {
    return { ok: false, message: "Several articles were just started. Wait a few minutes before the next." };
  }
  const busy = { ok: false, message: "An article is being written right now. Wait until it is done." };
  if (await isArticleRunning()) return busy;

  const startedAt = new Date().toISOString();
  const running = startArticleNow(mode);
  if (!running) return busy;
  // The article takes minutes: this tells Next.js the work goes on after the response.
  after(() => running);

  void logActivity({
    actor: actorLabel(session),
    action: "blog.autopilot_manual",
    entity: "blog",
    detail: mode === "PUBLISH" ? "Write and publish one now" : "Write one draft now",
  });
  return {
    ok: true,
    startedAt,
    message:
      mode === "PUBLISH"
        ? "Writing and publishing an article. It takes one to three minutes; this panel updates by itself."
        : "Writing a draft. It takes one to three minutes; this panel updates by itself.",
  };
}
