import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Serve pdf.js worker from node_modules (not vendored in /public — avoids
 * committing minified blobs that trip secret scanners).
 */
export async function GET() {
  const filePath = path.join(
    process.cwd(),
    "node_modules",
    "pdfjs-dist",
    "build",
    "pdf.worker.min.mjs",
  );
  try {
    const body = await readFile(filePath);
    return new Response(body, {
      headers: {
        "Content-Type": "text/javascript; charset=utf-8",
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  } catch {
    return new Response("pdf.worker not found", { status: 404 });
  }
}
