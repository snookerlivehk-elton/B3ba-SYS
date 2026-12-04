/**
 * PDF §5.2b Save Gate for SupplyOffer.
 * G1–G3 hard-block save; other missing fields → isIncomplete + badge.
 */

export type SaveGateHardCode = "G1" | "G2" | "G3";

export type SaveGatePackageInput = {
  moq?: number | null;
  unitPriceAmount?: number | null;
  currency?: string | null;
};

export type SaveGateInput = {
  goodsForm?: string | null;
  brand?: string | null;
  model?: string | null;
  quantityAvailable?: number | null;
  title?: string | null;
  originRegion?: string | null;
  originCity?: string | null;
  deliveryRegion?: string | null;
  deliveryCity?: string | null;
  goodsCondition?: string | null;
  packages?: SaveGatePackageInput[];
};

export type SaveGateResult = {
  /** False when any of G1–G3 fail — do not persist. */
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

/** Evaluate §5.2b G1–G3 + soft incompleteness checklist. */
export function evaluateSaveGate(input: SaveGateInput): SaveGateResult {
  const hardFailures: SaveGateHardCode[] = [];
  const hardMessages: string[] = [];

  // G1: goodsForm required
  if (!hasText(input.goodsForm)) {
    hardFailures.push("G1");
    hardMessages.push("G1：请填写货品形态（goodsForm）");
  }

  // G2: brand OR model
  if (!hasText(input.brand) && !hasText(input.model)) {
    hardFailures.push("G2");
    hardMessages.push("G2：品牌或型号至少填一项");
  }

  // G3: quantityAvailable > 0 OR any package moq > 0
  const packages = input.packages ?? [];
  const hasQty = positiveNumber(input.quantityAvailable);
  const hasMoq = packages.some((p) => positiveNumber(p.moq));
  if (!hasQty && !hasMoq) {
    hardFailures.push("G3");
    hardMessages.push("G3：可售数量 > 0，或任一套餐 MOQ > 0");
  }

  const missingFields: string[] = [];
  if (!hasText(input.title)) missingFields.push("title");
  if (!hasText(input.originRegion) && !hasText(input.originCity)) {
    missingFields.push("origin");
  }
  if (!hasText(input.deliveryRegion) && !hasText(input.deliveryCity)) {
    missingFields.push("delivery");
  }
  if (!hasText(input.goodsCondition)) missingFields.push("goodsCondition");
  if (packages.length === 0) {
    missingFields.push("packages");
  } else if (!packages.some((p) => positiveNumber(p.unitPriceAmount))) {
    missingFields.push("unitPrice");
  }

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
