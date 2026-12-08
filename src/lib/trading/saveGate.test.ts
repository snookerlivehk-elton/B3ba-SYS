import { describe, expect, it } from "vitest";
import {
  evaluateSaveGate,
  incompleteCreatorReminder,
  INCOMPLETE_BADGE_LABEL,
} from "./saveGate";

describe("evaluateSaveGate (incomplete = amount／payment／locations)", () => {
  it("blocks when G1 and G4 fail", () => {
    const result = evaluateSaveGate({});
    expect(result.canSave).toBe(false);
    expect(result.hardFailures).toEqual(["G1", "G4"]);
    expect(result.hardMessages.length).toBe(2);
  });

  it("passes hard gate with packageTag + locations; brand／qty not required", () => {
    const result = evaluateSaveGate({
      packageTag: "SPOT",
      tradeLocations: ["国内"],
      paymentMethods: ["TT"],
      costMin: 16,
      quoteMin: 18,
    });
    expect(result.canSave).toBe(true);
    expect(result.hardFailures).toEqual([]);
    expect(result.isIncomplete).toBe(false);
    expect(result.missingFields).toEqual([]);
  });

  it("does not hard-fail on missing brand／qty", () => {
    const result = evaluateSaveGate({
      packageTag: "FORWARD",
      tradeLocations: ["香港"],
    });
    expect(result.canSave).toBe(true);
    expect(result.hardFailures).toEqual([]);
    expect(result.isIncomplete).toBe(true);
    expect(result.missingFields).toEqual(
      expect.arrayContaining(["paymentMethods", "amount"]),
    );
    expect(result.missingFields).not.toContain("nicLabel");
    expect(result.missingFields).not.toContain("templateNote");
  });

  it("marks soft incompleteness only for amount／payment／locations", () => {
    const result = evaluateSaveGate({
      packageTag: "SPOT",
      tradeLocations: ["国内"],
      offlineCollect: true,
      nicLabel: null,
      templateNote: null,
    });
    expect(result.canSave).toBe(true);
    expect(result.isIncomplete).toBe(true);
    expect(result.missingFields).toEqual(["paymentMethods", "amount"]);
  });

  it("treats either cost or quote as satisfying amount", () => {
    const viaCost = evaluateSaveGate({
      packageTag: "SPOT",
      tradeLocations: ["国内"],
      paymentMethods: ["TT"],
      costMax: 17,
    });
    const viaQuote = evaluateSaveGate({
      packageTag: "SPOT",
      tradeLocations: ["国内"],
      paymentMethods: ["TT"],
      quoteMin: 18,
    });
    expect(viaCost.isIncomplete).toBe(false);
    expect(viaQuote.isIncomplete).toBe(false);
  });

  it("exports incomplete badge + creator reminder copy", () => {
    expect(INCOMPLETE_BADGE_LABEL).toBe("资料不完整");
    expect(incompleteCreatorReminder("业务用户 A")).toBe(
      "请提醒发起人 业务用户 A 补齐资料",
    );
  });
});
