/**
 * SupplyOffer Save Gate (prefs 2026-12-05／09).
 * Hard: packageTag + tradeLocations（Party／status checked in actions）.
 * Soft incompleteness: 金额／付款方式／交易地点 only.
 */

import type { PackageTag } from "@prisma/client";

export type SaveGateHardCode = "G1" | "G4";

export type SaveGateInput = {
  packageTag?: PackageTag | null;
  brand?: string | null;
  model?: string | null;
  quantityAvailable?: number | null;
  moq?: number | null;
  tradeLocations?: string[] | null;
  nicLabel?: string | null;
  paymentMethods?: string[] | null;
  currencies?: string[] | null;
  /** @deprecated use currencies */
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

/** Soft incompleteness checklist — only amount／payment／tradeLocations. */
export function incompleteMissingFields(input: {
  tradeLocations?: string[] | null;
  paymentMethods?: string[] | null;
  costMin?: number | null;
  costMax?: number | null;
  quoteMin?: number | null;
  quoteMax?: number | null;
  /** Customer target price */
  targetPrice?: number | null;
  /** When true, amount uses targetPrice instead of cost／quote */
  amountFromTargetPrice?: boolean;
}): string[] {
  const missingFields: string[] = [];
  if (!hasItems(input.tradeLocations)) missingFields.push("tradeLocations");
  if (!hasItems(input.paymentMethods)) missingFields.push("paymentMethods");
  const hasAmt = input.amountFromTargetPrice
    ? positiveNumber(input.targetPrice)
    : positiveNumber(input.costMin) ||
      positiveNumber(input.costMax) ||
      positiveNumber(input.quoteMin) ||
      positiveNumber(input.quoteMax);
  if (!hasAmt) missingFields.push("amount");
  return missingFields;
}

/** Evaluate hard gate + soft incompleteness checklist. */
export function evaluateSaveGate(input: SaveGateInput): SaveGateResult {
  const hardFailures: SaveGateHardCode[] = [];
  const hardMessages: string[] = [];

  // G1: packageTag (现货／期货)
  if (input.packageTag !== "SPOT" && input.packageTag !== "FORWARD") {
    hardFailures.push("G1");
    hardMessages.push("G1：请选择套餐标签（现货／期货）");
  }

  // G4: tradeLocations* required to save
  if (!hasItems(input.tradeLocations)) {
    hardFailures.push("G4");
    hardMessages.push("G4：请至少选择一个交易地点");
  }

  const missingFields = incompleteMissingFields({
    tradeLocations: input.tradeLocations,
    paymentMethods: input.paymentMethods,
    costMin: input.costMin,
    costMax: input.costMax,
    quoteMin: input.quoteMin,
    quoteMax: input.quoteMax,
  });

  return {
    canSave: hardFailures.length === 0,
    hardFailures,
    hardMessages,
    missingFields,
    isIncomplete: missingFields.length > 0,
  };
}

export const INCOMPLETE_BADGE_LABEL = "资料不完整";

export const INCOMPLETE_FIELD_LABELS: Record<string, string> = {
  amount: "金额",
  paymentMethods: "付款方式",
  tradeLocations: "交易地点",
};

export function incompleteCreatorReminder(creatorDisplayName: string): string {
  return `请提醒发起人 ${creatorDisplayName} 补齐资料`;
}
