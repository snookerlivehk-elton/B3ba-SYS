import type { DealStatus } from "@prisma/client";

export const DEAL_STATUS_LABELS: Record<DealStatus, string> = {
  CONTINUE: "继续",
  TERMINATED: "终止",
};

/** Deal NOTE title tags（货方预备中／买方预备中 + 跟进） */
export const DEAL_NOTE_TITLE_TAG_PRESETS = [
  "货方预备中",
  "买方预备中",
  "跟进",
] as const;

export type DealNoteTitleTagPreset =
  (typeof DEAL_NOTE_TITLE_TAG_PRESETS)[number];

export function isDealNoteTitleTagPreset(
  value: string,
): value is DealNoteTitleTagPreset {
  return (DEAL_NOTE_TITLE_TAG_PRESETS as readonly string[]).includes(value);
}

export function parseDealStatus(
  raw: FormDataEntryValue | string | null | undefined,
): DealStatus | null {
  const v = String(raw ?? "").trim();
  if (v === "CONTINUE" || v === "TERMINATED") return v;
  return null;
}

/** Header「货 A × 客 B／C…」 */
export function formatDealHeader(args: {
  supplyLabel: string;
  customerLabels: string[];
}): string {
  const supply = args.supplyLabel.trim() || "（无标题货源）";
  const customers =
    args.customerLabels.map((c) => c.trim()).filter(Boolean).join("／") ||
    "（无客源）";
  return `货 ${supply} × 客 ${customers}`;
}

export function supplyDisplayLabel(offer: {
  title?: string | null;
  brand?: string | null;
  model?: string | null;
}): string {
  return (
    offer.title?.trim() ||
    [offer.brand, offer.model].filter(Boolean).join(" ") ||
    "无标题货源"
  );
}

export function customerDisplayLabel(lead: {
  title?: string | null;
  companyName?: string | null;
}): string {
  return lead.title?.trim() || lead.companyName?.trim() || "无标题客源";
}
