/**
 * PDF §5.2b Save Gate for SupplyOffer (field overhaul 2026-12-05).
 * G1 packageTag；G2 brand OR model；G3 qty OR moq；tradeLocations hard.
 * Other missing → isIncomplete + badge.
 */

import type { PackageTag } from "@prisma/client";

export type SaveGateHardCode = "G1" | "G2" | "G3" | "G4";

export type SaveGateInput = {
  packageTag?: PackageTag | null;
  brand?: string | null;
  model?: string | null;
  quantityAvailable?: number | null;
  moq?: number | null;
  tradeLocations?: string[] | null;
  nicLabel?: string | null;
  paymentMethods?: string[] | null;
  currency?: string | null;
  costMin?: number | null;
  costMax?: number | null;
  quoteMin?: number | null;
  quoteMax?: number | null;
  offlineCollect?: boolean | null;
  templateNote?: string | null;
};

export type SaveGateResult = {
  /** False when any hard rule fails — do not persist. */
  canSave: boolean;
  hardFailures: SaveGateHardCode[];
  hardMessages: string[];
  /** Soft checklist keys stored on SupplyOffer.missingFields */
  missingFields: string[];
  isIncomplete: boolean;
};

function hasText(value: string | null | undefined): boolean {
  return Boolean(value && value.trim().length > 0);
}

function positiveNumber(value: number | null | undefined): boolean {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function hasItems(values: string[] | null | undefined): boolean {
  return Boolean(values && values.some((v) => hasText(v)));
}

/** Evaluate §5.2b-aligned hard gate + soft incompleteness checklist. */
export function evaluateSaveGate(input: SaveGateInput): SaveGateResult {
  const hardFailures: SaveGateHardCode[] = [];
  const hardMessages: string[] = [];

  // G1: packageTag (现货／期货) — replaces legacy goodsForm
  if (input.packageTag !== "SPOT" && input.packageTag !== "FORWARD") {
    hardFailures.push("G1");
    hardMessages.push("G1：请选择套餐标签（现货／期货）");
  }

  // G2: brand OR model
  if (!hasText(input.brand) && !hasText(input.model)) {
    hardFailures.push("G2");
    hardMessages.push("G2：品牌或型号至少填一项");
  }

  // G3: quantityAvailable > 0 OR moq > 0
  if (!positiveNumber(input.quantityAvailable) && !positiveNumber(input.moq)) {
    hardFailures.push("G3");
    hardMessages.push("G3：可售数量 > 0，或 MOQ > 0");
  }

  // G4: tradeLocations* required
  if (!hasItems(input.tradeLocations)) {
    hardFailures.push("G4");
    hardMessages.push("G4：请至少选择一个交易地点");
  }

  const missingFields: string[] = [];
  if (!hasText(input.nicLabel)) missingFields.push("nicLabel");
  if (!hasItems(input.paymentMethods)) missingFields.push("paymentMethods");
  if (!hasText(input.currency)) missingFields.push("currency");
  if (!positiveNumber(input.costMin) && !positiveNumber(input.costMax)) {
    missingFields.push("costMin");
  }
  if (!positiveNumber(input.quoteMin) && !positiveNumber(input.quoteMax)) {
    missingFields.push("quoteMin");
  }
  if (input.offlineCollect == null) missingFields.push("offlineCollect");
  if (!hasText(input.templateNote)) missingFields.push("templateNote");

  return {
    canSave: hardFailures.length === 0,
    hardFailures,
    hardMessages,
    missingFields,
    isIncomplete: missingFields.length > 0,
  };
}

export const INCOMPLETE_BADGE_LABEL = "资料不完整";

export function incompleteCreatorReminder(creatorDisplayName: string): string {
  return `请提醒发起人 ${creatorDisplayName} 补齐资料`;
}
