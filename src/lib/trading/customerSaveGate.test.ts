import { describe, expect, it } from "vitest";
import { evaluateCustomerSaveGate } from "./customerSaveGate";

describe("evaluateCustomerSaveGate (field overhaul)", () => {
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
    expect(result.missingFields).toEqual(
      expect.arrayContaining([
        "brandOrModel",
        "nicLabel",
        "paymentMethods",
        "templateNote",
      ]),
    );
  });

  it("marks complete when brand/model/nic/payment/notes present", () => {
    const result = evaluateCustomerSaveGate({
      packageTag: "SPOT",
      tradeLocations: ["香港"],
      brand: "NVIDIA",
      model: "H100",
      nicLabel: "4T",
      paymentMethods: ["TT"],
      currency: "CNY",
      needsOfflineCollect: false,
      templateNote: "实客",
    });
    expect(result.canSave).toBe(true);
    expect(result.isIncomplete).toBe(false);
    expect(result.missingFields).toEqual([]);
  });

  it("soft-flags needsOfflineCollect when null", () => {
    const result = evaluateCustomerSaveGate({
      packageTag: "SPOT",
      tradeLocations: ["香港"],
      brand: "NVIDIA",
      model: "H100",
      nicLabel: "4T",
      paymentMethods: ["TT"],
      currency: "CNY",
      needsOfflineCollect: null,
      templateNote: "实客",
    });
    expect(result.canSave).toBe(true);
    expect(result.missingFields).toContain("needsOfflineCollect");
  });
});
