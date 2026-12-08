/**
 * Build Content-Disposition for file responses.
 * Prefer attachment for PDF on mobile — inline opens chrome-less viewers with no exit.
 */
export function contentDispositionForFile(
  fileName: string,
  mode: "attachment" | "inline",
): string {
  const safe = (fileName || "file").split(/[/\\]/).pop() || "file";
  return `${mode}; filename*=UTF-8''${encodeURIComponent(safe)}`;
}

/**
 * Append or flip ?inline=1 / strip for download URLs served by /api/files.
 * Absolute OSS URLs are returned unchanged (CDN handles disposition separately).
 */
export function withFileInlineParam(
  url: string,
  inline: boolean,
): string {
  if (!url || !url.startsWith("/")) return url;
  try {
    const u = new URL(url, "http://local.invalid");
    if (inline) u.searchParams.set("inline", "1");
    else u.searchParams.delete("inline");
    return `${u.pathname}${u.search}`;
  } catch {
    return url;
  }
}
