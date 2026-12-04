import { NextRequest, NextResponse } from "next/server";
import { getObjectStorage, isOssLiveConfigured } from "@/lib/oss";
import { LocalObjectStorage } from "@/lib/oss/local";
import { getTradingContext } from "@/lib/auth/session";

export const runtime = "nodejs";

/**
 * Serve local/dev stub blobs. When Aliyun OSS is configured, redirect to a signed URL.
 */
export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ key: string[] }> },
) {
  const session = await getTradingContext();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { key: parts } = await ctx.params;
  const key = parts.map(decodeURIComponent).join("/");
  if (!key || key.includes("..")) {
    return NextResponse.json({ error: "Bad key" }, { status: 400 });
  }

  if (isOssLiveConfigured()) {
    const signed = await getObjectStorage().getSignedUrl({
      key,
      expiresSeconds: 3600,
    });
    return NextResponse.redirect(signed);
  }

  const storage = new LocalObjectStorage();
  const buf = await storage.read(key);
  if (!buf) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const lower = key.toLowerCase();
  let contentType = "application/octet-stream";
  if (lower.endsWith(".pdf")) contentType = "application/pdf";
  else if (lower.endsWith(".png")) contentType = "image/png";
  else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg"))
    contentType = "image/jpeg";
  else if (lower.endsWith(".webp")) contentType = "image/webp";
  else if (lower.endsWith(".txt")) contentType = "text/plain; charset=utf-8";

  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=60",
    },
  });
}
