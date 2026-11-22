import { NextResponse } from "next/server";
import { UnreadableImageError, blogImageBase, storeBlogImage } from "@/lib/blog-images";

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Stores a blog hero image and returns its public URL. Called by
 * scripts/daily-content-automation.mjs and authenticated like /api/blog.
 *
 *   POST /api/blog-images?name=<post-slug>     body: the image bytes
 *
 * The stored name ends in a hash of the image, so a URL never changes what it
 * shows and can be cached for good.
 */
export async function POST(req: Request) {
  const apiKey = req.headers.get("x-api-key");
  if (!apiKey || apiKey !== process.env.BLOG_API_KEY) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const name = new URL(req.url).searchParams.get("name") ?? "";
  if (!blogImageBase(name)) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const upload = Buffer.from(await req.arrayBuffer());
  if (upload.length === 0) {
    return NextResponse.json({ error: "The request has no image" }, { status: 400 });
  }
  if (upload.length > MAX_BYTES) {
    return NextResponse.json({ error: "The image is larger than 8 MB" }, { status: 413 });
  }

  try {
    const stored = await storeBlogImage(upload, name);
    return NextResponse.json(stored, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof UnreadableImageError) {
      return NextResponse.json({ error: err.message }, { status: 415 });
    }
    const message = err instanceof Error ? err.message : "Failed to store the image";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
