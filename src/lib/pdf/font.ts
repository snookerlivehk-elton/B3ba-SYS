import { accessSync, constants } from "fs";
import path from "path";

const BUNDLED = path.join(
  process.cwd(),
  "assets",
  "fonts",
  "DroidSansFallback.ttf",
);

const SYSTEM_CANDIDATES = [
  "/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf",
  "/usr/share/fonts/truetype/droid/DroidSansFallback.ttf",
  "/usr/share/fonts/truetype/wqy/wqy-microhei.ttc",
  "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
  "/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc",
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
 * Prefers PDF_CJK_FONT_PATH, then bundled asset, then common Linux paths.
 */
export function resolveCjkFontPath(): string {
  const fromEnv = process.env.PDF_CJK_FONT_PATH?.trim();
  if (fromEnv && exists(fromEnv)) return fromEnv;
  if (exists(BUNDLED)) return BUNDLED;
  for (const candidate of SYSTEM_CANDIDATES) {
    if (exists(candidate)) return candidate;
  }
  throw new Error(
    "缺少中文字体：请设置 PDF_CJK_FONT_PATH 或放置 assets/fonts/DroidSansFallback.ttf",
  );
}

export function isCollectionFont(fontPath: string): boolean {
  return fontPath.toLowerCase().endsWith(".ttc");
}
