import { createHash } from "node:crypto";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/seo";

/**
 * Blog hero images live in the database (BlogImage), not on disk, because a
 * Hostinger deploy replaces the app's folders. They are served by
 * /blog-images/[name]. Used by POST /api/blog-images and the article autopilot.
 */

const MAX_WIDTH = 1600;

export class UnreadableImageError extends Error {}

/** The part of the file name taken from the post: lower case letters, digits and dashes. */
export function blogImageBase(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * Stores an image as WebP and returns its public URL. The stored name ends in
 * a hash of the image, so a URL never changes what it shows and can be cached
 * for good; storing the same image twice keeps one row.
 */
export async function storeBlogImage(input: Buffer, name: string): Promise<{ url: string; width: number; height: number }> {
  const base = blogImageBase(name);
  if (!base) throw new Error("The image needs a name");

  let data: Uint8Array<ArrayBuffer>;
  let width: number;
  let height: number;
  try {
    const encoded = await sharp(input, { failOn: "error" })
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    data = new Uint8Array(encoded.data);
    width = encoded.info.width;
    height = encoded.info.height;
  } catch {
    throw new UnreadableImageError("The upload is not a readable image");
  }

  const hash = createHash("sha256").update(data).digest("hex").slice(0, 10);
  const file = `${base}-${hash}.webp`;
  await prisma.blogImage.upsert({
    where: { name: file },
    update: {},
    create: { name: file, data, width, height },
  });
  return { url: `${SITE_URL}/blog-images/${file}`, width, height };
}
