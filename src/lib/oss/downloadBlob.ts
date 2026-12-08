/**
 * Browser helper: fetch a same-origin file URL and trigger a real download.
 * Avoids iOS Safari／WebView chrome-less PDF viewers (no back／close).
 */
export async function downloadBlobFromUrl(
  url: string,
  fileName: string,
): Promise<void> {
  const res = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(
      res.status === 401
        ? "未登录或会话已过期，请重新登录后再下载"
        : res.status === 404
          ? "找不到 PDF 档案（可能尚未生成或存储路径失效）"
          : `下载失败（HTTP ${res.status}）`,
    );
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = fileName || "document.pdf";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
