import { describe, expect, it } from "vitest";
import {
  evaluateSaveGate,
  incompleteCreatorReminder,
  INCOMPLETE_BADGE_LABEL,
} from "./saveGate";

describe("evaluateSaveGate §5.2b (field overhaul)", () => {
  it("blocks when G1–G4 all fail", () => {
    const result = evaluateSaveGate({});
    expect(result.canSave).toBe(false);
    expect(result.hardFailures).toEqual(["G1", "G2", "G3", "G4"]);
    expect(result.hardMessages.length).toBe(4);
  });

  it("passes hard gate with packageTag + brand + qty + locations", () => {
    const result = evaluateSaveGate({
      packageTag: "SPOT",
      brand: "NVIDIA",
      quantityAvailable: 4,
      tradeLocations: ["国内"],
      nicLabel: "3T",
      paymentMethods: ["TT"],
      currency: "CNY",
      costMin: 16,
      costMax: 17,
      quoteMin: 18,
      quoteMax: 19,
      offlineCollect: false,
      templateNote: "可验",
    });
    expect(result.canSave).toBe(true);
    expect(result.hardFailures).toEqual([]);
    expect(result.isIncomplete).toBe(false);
    expect(result.missingFields).toEqual([]);
  });

  it("accepts G2 via model and G3 via moq", () => {
    const result = evaluateSaveGate({
      packageTag: "FORWARD",
      model: "H100-80G",
      moq: 2,
      tradeLocations: ["香港"],
    });
    expect(result.canSave).toBe(true);
    expect(result.hardFailures).toEqual([]);
    expect(result.isIncomplete).toBe(true);
    expect(result.missingFields).toContain("quoteMin");
    expect(result.missingFields).toContain("paymentMethods");
  });

  it("marks soft incompleteness while still allowing save", () => {
    const result = evaluateSaveGate({
      packageTag: "SPOT",
      brand: "Dell",
      model: "R760",
      quantityAvailable: 1,
      tradeLocations: ["国内"],
      offlineCollect: true,
    });
    expect(result.canSave).toBe(true);
    expect(result.isIncomplete).toBe(true);
    expect(result.missingFields).toEqual(
      expect.arrayContaining([
        "nicLabel",
        "paymentMethods",
        "costMin",
        "quoteMin",
      ]),
    );
  });

  it("treats either end of cost／quote range as satisfying soft check", () => {
    const result = evaluateSaveGate({
      packageTag: "SPOT",
      brand: "Dell",
      quantityAvailable: 1,
      tradeLocations: ["国内"],
      nicLabel: "3T",
      paymentMethods: ["TT"],
      currency: "CNY",
      costMax: 17,
      quoteMin: 18,
      offlineCollect: false,
      templateNote: "ok",
    });
    expect(result.canSave).toBe(true);
    expect(result.missingFields).not.toContain("costMin");
    expect(result.missingFields).not.toContain("quoteMin");
    expect(result.isIncomplete).toBe(false);
  });

  it("exports incomplete badge + creator reminder copy", () => {
    expect(INCOMPLETE_BADGE_LABEL).toBe("资料不完整");
    expect(incompleteCreatorReminder("业务用户 A")).toBe(
      "请提醒发起人 业务用户 A 补齐资料",
    );
  });
});
