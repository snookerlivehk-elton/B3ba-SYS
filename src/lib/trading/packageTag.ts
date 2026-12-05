import type { PackageTag } from "@prisma/client";

export const PACKAGE_TAG_LABELS: Record<PackageTag, string> = {
  SPOT: "现货",
  FORWARD: "期货",
};

export const PACKAGE_TAG_OPTIONS: PackageTag[] = ["SPOT", "FORWARD"];

export function parsePackageTag(value: unknown): PackageTag | null {
  if (value === "SPOT" || value === "FORWARD") return value;
  const s = String(value ?? "").trim();
  if (!s) return null;
  if (s === "现货" || s === "現貨" || s.toLowerCase() === "spot") return "SPOT";
  if (s === "期货" || s === "期貨" || s.toLowerCase() === "forward") {
    return "FORWARD";
  }
  return null;
}

export function packageTagLabel(tag: PackageTag | null | undefined): string {
  if (!tag) return "";
  return PACKAGE_TAG_LABELS[tag] ?? String(tag);
}
