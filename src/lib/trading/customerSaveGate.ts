/**
 * CustomerLead Save Gate — prefs 2026-12-05／09.
 * Hard: packageTag + tradeLocations（title auto-generated；Party／status in actions）.
 * Soft incompleteness: 金额／付款方式／交易地点 only.
 */

import type { PackageTag } from "@prisma/client";
import {
  INCOMPLETE_BADGE_LABEL,
  incompleteCreatorReminder,
  incompleteMissingFields,
} from "./saveGate";

export type CustomerSaveGateHardCode = "C1" | "C2";

export type CustomerSaveGateInput = {
  packageTag?: PackageTag | null;
  tradeLocations?: string[] | null;
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  paymentMethods?: string[] | null;
  currencies?: string[] | null;
  /** @deprecated use currencies */
  currency?: string | null;
  targetPrice?: number | null;
  needsOfflineCollect?: boolean | null;
  templateNote?: string | null;
  /** Auto title always filled on save; kept for completeness checks only */
  title?: string | null;
};

export type CustomerSaveGateResult = {
  canSave: boolean;
  hardFailures: CustomerSaveGateHardCode[];
  hardMessages: string[];
  missingFields: string[];
  isIncomplete: boolean;
};

function hasText(value: string | null | undefined): boolean {
  return Boolean(value && value.trim().length > 0);
}

function hasItems(values: string[] | null | undefined): boolean {
  return Boolean(values && values.some((v) => hasText(v)));
}

export function evaluateCustomerSaveGate(
  input: CustomerSaveGateInput,
): CustomerSaveGateResult {
  const hardFailures: CustomerSaveGateHardCode[] = [];
  const hardMessages: string[] = [];

  // C1: packageTag*
  if (input.packageTag !== "SPOT" && input.packageTag !== "FORWARD") {
    hardFailures.push("C1");
    hardMessages.push("C1：请选择套餐标签（现货／期货）");
  }

  // C2: tradeLocations*
  if (!hasItems(input.tradeLocations)) {
    hardFailures.push("C2");
    hardMessages.push("C2：请至少选择一个交易地点");
  }

  const missingFields = incompleteMissingFields({
    tradeLocations: input.tradeLocations,
    paymentMethods: input.paymentMethods,
    targetPrice: input.targetPrice,
    amountFromTargetPrice: true,
  });

  return {
    canSave: hardFailures.length === 0,
    hardFailures,
    hardMessages,
    missingFields,
    isIncomplete: missingFields.length > 0,
  };
}

export { INCOMPLETE_BADGE_LABEL, incompleteCreatorReminder };
