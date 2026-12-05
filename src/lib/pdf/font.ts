import { accessSync, constants } from "fs";
import path from "path";

const BUNDLED = path.join(
  process.cwd(),
  "assets",
  "fonts",
  "NotoSansSC-Regular.otf",
);

/** Linux / Aliyun ECS candidates (Latin + CJK). Prefer Noto / WenQuanYi over Droid. */
const SYSTEM_CANDIDATES = [
  "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
  "/usr/share/fonts/opentype/noto/NotoSansCJKsc-Regular.otf",
  "/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc",
  "/usr/share/fonts/truetype/noto/NotoSansSC-Regular.otf",
  "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc",
  "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
  // Droid "Full" is still Latin-less on many distros — last resort only.
  "/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf",
  "/usr/share/fonts/truetype/droid/DroidSansFallback.ttf",
];

function exists(filePath: string): boolean {
  try {
    accessSync(filePath, constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolve a CJK-capable font for PDFKit.
 * Prefers PDF_CJK_FONT_PATH, then bundled Noto Sans SC, then common Linux paths.
 */
export function resolveCjkFontPath(): string {
  const fromEnv = process.env.PDF_CJK_FONT_PATH?.trim();
  if (fromEnv && exists(fromEnv)) return fromEnv;
  if (exists(BUNDLED)) return BUNDLED;
  for (const candidate of SYSTEM_CANDIDATES) {
    if (exists(candidate)) return candidate;
  }
  throw new Error(
    "缺少中文字体：请设置 PDF_CJK_FONT_PATH 或放置 assets/fonts/NotoSansSC-Regular.otf",
  );
}

export function isCollectionFont(fontPath: string): boolean {
  return fontPath.toLowerCase().endsWith(".ttc");
}

/**
 * Face name for TTC collections when registering with PDFKit.
 * Noto Sans CJK OTC／TTC uses "Noto Sans CJK SC"; WenQuanYi uses its own name.
 */
export function collectionFontFace(fontPath: string): string {
  const lower = fontPath.toLowerCase();
  if (lower.includes("wqy") || lower.includes("microhei") || lower.includes("zenhei")) {
    return "WenQuanYi Micro Hei";
  }
  // Default for Noto Sans CJK *.ttc on Aliyun / Ubuntu
  return "Noto Sans CJK SC";
}
