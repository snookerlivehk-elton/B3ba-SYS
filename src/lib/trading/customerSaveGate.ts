/**
 * CustomerLead Save Gate — soft incompleteness only.
 *
 * PDF §5.2b G1–G3 applies to SupplyOffer (goodsForm / brand|model / qty|moq).
 * There is **no exact §5.2b** for CustomerLead. This module mirrors the supply
 * template *shape* where sensible:
 *   - Hard: title required (schema + create/save)
 *   - Soft: company / contact / quantity / targetPrice → isIncomplete + badge
 * Party is validated outside the gate (same as supply).
 */

import { INCOMPLETE_BADGE_LABEL, incompleteCreatorReminder } from "./saveGate";

export type CustomerSaveGateHardCode = "C1";

export type CustomerSaveGateInput = {
  title?: string | null;
  companyName?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  quantityMin?: number | null;
  quantityMax?: number | null;
  targetPrice?: number | null;
};

export type CustomerSaveGateResult = {
  /** False when hard rules fail — do not persist. */
  canSave: boolean;
  hardFailures: CustomerSaveGateHardCode[];
  hardMessages: string[];
  /** Soft checklist keys stored on CustomerLead.missingFields */
  missingFields: string[];
  isIncomplete: boolean;
};

function hasText(value: string | null | undefined): boolean {
  return Boolean(value && value.trim().length > 0);
}

function positiveNumber(value: number | null | undefined): boolean {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** Soft-only customer gate (documented: no exact §5.2b). */
export function evaluateCustomerSaveGate(
  input: CustomerSaveGateInput,
): CustomerSaveGateResult {
  const hardFailures: CustomerSaveGateHardCode[] = [];
  const hardMessages: string[] = [];

  // C1: title required (aligns with required String on CustomerLead)
  if (!hasText(input.title)) {
    hardFailures.push("C1");
    hardMessages.push("C1：请填写标题");
  }

  const missingFields: string[] = [];
  if (!hasText(input.companyName)) missingFields.push("companyName");
  if (
    !hasText(input.contactName) &&
    !hasText(input.contactPhone) &&
    !hasText(input.contactEmail)
  ) {
    missingFields.push("contact");
  }
  if (
    !positiveNumber(input.quantityMin) &&
    !positiveNumber(input.quantityMax)
  ) {
    missingFields.push("quantity");
  }
  if (!positiveNumber(input.targetPrice)) missingFields.push("targetPrice");

  return {
    canSave: hardFailures.length === 0,
    hardFailures,
    hardMessages,
    missingFields,
    isIncomplete: missingFields.length > 0,
  };
}

export { INCOMPLETE_BADGE_LABEL, incompleteCreatorReminder };
