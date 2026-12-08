import { describe, expect, it } from "vitest";
import {
  evaluateSaveGate,
  incompleteCreatorReminder,
  INCOMPLETE_BADGE_LABEL,
} from "./saveGate";

describe("evaluateSaveGate (incomplete = payment／locations only)", () => {
  it("blocks when G1 and G4 fail", () => {
    const result = evaluateSaveGate({});
    expect(result.canSave).toBe(false);
    expect(result.hardFailures).toEqual(["G1", "G4"]);
    expect(result.hardMessages.length).toBe(2);
  });

  it("passes complete when payment + locations present even without amount", () => {
    const result = evaluateSaveGate({
      packageTag: "SPOT",
      tradeLocations: ["国内"],
      paymentMethods: ["TT"],
    });
    expect(result.canSave).toBe(true);
    expect(result.hardFailures).toEqual([]);
    expect(result.isIncomplete).toBe(false);
    expect(result.missingFields).toEqual([]);
  });

  it("does not hard-fail on missing brand／qty; soft only payment", () => {
    const result = evaluateSaveGate({
      packageTag: "FORWARD",
      tradeLocations: ["香港"],
    });
    expect(result.canSave).toBe(true);
    expect(result.hardFailures).toEqual([]);
    expect(result.isIncomplete).toBe(true);
    expect(result.missingFields).toEqual(["paymentMethods"]);
    expect(result.missingFields).not.toContain("amount");
  });

  it("ignores missing cost／quote for incompleteness", () => {
    const result = evaluateSaveGate({
      packageTag: "SPOT",
      tradeLocations: ["国内"],
      paymentMethods: ["TT"],
      costMin: null,
      quoteMin: null,
    });
    expect(result.canSave).toBe(true);
    expect(result.isIncomplete).toBe(false);
    expect(result.missingFields).toEqual([]);
  });

  it("exports incomplete badge + creator reminder copy", () => {
    expect(INCOMPLETE_BADGE_LABEL).toBe("资料不完整");
    expect(incompleteCreatorReminder("业务用户 A")).toBe(
      "请提醒发起人 业务用户 A 补齐资料",
    );
  });
});
