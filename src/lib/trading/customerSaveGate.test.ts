import { describe, expect, it } from "vitest";
import { evaluateCustomerSaveGate } from "./customerSaveGate";

describe("evaluateCustomerSaveGate (incomplete = amount／payment／locations)", () => {
  it("hard-blocks missing packageTag (C1)", () => {
    const result = evaluateCustomerSaveGate({
      tradeLocations: ["香港"],
      brand: "NVIDIA",
    });
    expect(result.canSave).toBe(false);
    expect(result.hardFailures).toEqual(["C1"]);
    expect(result.hardMessages[0]).toContain("套餐标签");
  });

  it("hard-blocks empty tradeLocations (C2)", () => {
    const result = evaluateCustomerSaveGate({
      packageTag: "SPOT",
      tradeLocations: [],
    });
    expect(result.canSave).toBe(false);
    expect(result.hardFailures).toContain("C2");
  });

  it("allows save when hard fields present even if soft missing", () => {
    const result = evaluateCustomerSaveGate({
      packageTag: "FORWARD",
      tradeLocations: ["国内"],
    });
    expect(result.canSave).toBe(true);
    expect(result.isIncomplete).toBe(true);
    expect(result.missingFields).toEqual(["paymentMethods", "amount"]);
    expect(result.missingFields).not.toContain("brandOrModel");
    expect(result.missingFields).not.toContain("nicLabel");
  });

  it("marks complete when payment + amount present", () => {
    const result = evaluateCustomerSaveGate({
      packageTag: "SPOT",
      tradeLocations: ["香港"],
      paymentMethods: ["TT"],
      targetPrice: 50,
    });
    expect(result.canSave).toBe(true);
    expect(result.isIncomplete).toBe(false);
    expect(result.missingFields).toEqual([]);
  });

  it("does not soft-flag needsOfflineCollect or notes", () => {
    const result = evaluateCustomerSaveGate({
      packageTag: "SPOT",
      tradeLocations: ["香港"],
      paymentMethods: ["TT"],
      targetPrice: 12,
      needsOfflineCollect: null,
      templateNote: null,
    });
    expect(result.canSave).toBe(true);
    expect(result.missingFields).toEqual([]);
    expect(result.isIncomplete).toBe(false);
  });
});
