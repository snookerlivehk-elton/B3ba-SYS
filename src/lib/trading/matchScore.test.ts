import { describe, expect, it } from "vitest";
import {
  MATCH_WEIGHTS,
  isAnyToken,
  rankMatchHits,
  scoreSupplyCustomerMatch,
} from "./matchScore";
import { UNSPECIFIED_FIELD_VALUE } from "./unspecifiedField";

describe("isAnyToken / 無指定 wildcard", () => {
  it("accepts ANY／任意／*／無指定／无指定／empty", () => {
    expect(isAnyToken("ANY")).toBe(true);
    expect(isAnyToken("任意")).toBe(true);
    expect(isAnyToken("*")).toBe(true);
    expect(isAnyToken(UNSPECIFIED_FIELD_VALUE)).toBe(true);
    expect(isAnyToken("无指定")).toBe(true);
    expect(isAnyToken("")).toBe(true);
    expect(isAnyToken(null)).toBe(true);
    expect(isAnyToken("NVIDIA")).toBe(false);
  });
});

describe("scoreSupplyCustomerMatch", () => {
  const baseSupply = {
    packageTag: "SPOT" as const,
    tradeLocations: ["香港", "国内"],
    brand: "NVIDIA",
    model: "H100-80G",
    nicLabel: "3T",
    paymentMethods: ["TT", "LC"],
    currencies: ["CNY", "USD"],
    offlineCollect: true,
  };

  const baseCustomer = {
    packageTag: "SPOT" as const,
    tradeLocations: ["香港"],
    brand: "NVIDIA",
    model: "H100-80G",
    nicLabel: "3T",
    paymentMethods: ["TT"],
    currencies: ["CNY"],
    offlineCollect: true,
  };

  it("scores a strong align high", () => {
    const result = scoreSupplyCustomerMatch(baseSupply, baseCustomer);
    expect(result.score).toBeGreaterThan(70);
    expect(result.breakdown.packageTag).toBe(MATCH_WEIGHTS.packageTag);
    expect(result.breakdown.brand).toBe(MATCH_WEIGHTS.brand);
    expect(result.breakdown.model).toBe(MATCH_WEIGHTS.model);
    expect(result.breakdown.memory).toBe(MATCH_WEIGHTS.memory);
    expect(result.breakdown.currency).toBeGreaterThan(0);
    expect(result.breakdown.offlineCollect).toBe(
      MATCH_WEIGHTS.offlineAlignBothYes,
    );
    expect(result.breakdown.locations).toBeGreaterThan(0);
    expect(result.breakdown.payment).toBeGreaterThan(0);
  });

  it("treats either-side 無指定 as full brand／model／memory points", () => {
    const supplyWild = scoreSupplyCustomerMatch(
      { ...baseSupply, brand: UNSPECIFIED_FIELD_VALUE, model: "", nicLabel: null },
      baseCustomer,
    );
    const customerWild = scoreSupplyCustomerMatch(baseSupply, {
      ...baseCustomer,
      brand: UNSPECIFIED_FIELD_VALUE,
      model: "任意",
      nicLabel: "any",
    });
    const bothWild = scoreSupplyCustomerMatch(
      { ...baseSupply, brand: "", model: UNSPECIFIED_FIELD_VALUE, nicLabel: "*" },
      {
        ...baseCustomer,
        brand: UNSPECIFIED_FIELD_VALUE,
        model: "",
        nicLabel: null,
      },
    );
    expect(supplyWild.breakdown.brand).toBe(MATCH_WEIGHTS.brand);
    expect(supplyWild.breakdown.model).toBe(MATCH_WEIGHTS.model);
    expect(supplyWild.breakdown.memory).toBe(MATCH_WEIGHTS.memory);
    expect(customerWild.breakdown.brand).toBe(MATCH_WEIGHTS.brand);
    expect(customerWild.breakdown.model).toBe(MATCH_WEIGHTS.model);
    expect(customerWild.breakdown.memory).toBe(MATCH_WEIGHTS.memory);
    expect(bothWild.breakdown.brand).toBe(MATCH_WEIGHTS.brand);
  });

  it("scores currency multi-select by overlap", () => {
    const overlap = scoreSupplyCustomerMatch(baseSupply, {
      ...baseCustomer,
      currencies: ["USD", "HKD"],
    });
    const none = scoreSupplyCustomerMatch(baseSupply, {
      ...baseCustomer,
      currencies: ["HKD"],
    });
    expect(overlap.breakdown.currency).toBeGreaterThan(0);
    expect(none.breakdown.currency).toBe(0);
  });

  it("demotes when customer needs offline collect but supply cannot", () => {
    const aligned = scoreSupplyCustomerMatch(
      { ...baseSupply, offlineCollect: true },
      { ...baseCustomer, offlineCollect: true },
    );
    const mismatch = scoreSupplyCustomerMatch(
      { ...baseSupply, offlineCollect: false },
      { ...baseCustomer, offlineCollect: true },
    );
    expect(mismatch.breakdown.offlineCollect).toBe(
      MATCH_WEIGHTS.offlineMismatchDemote,
    );
    expect(mismatch.score).toBeLessThan(aligned.score);
    expect(Number.isFinite(mismatch.score)).toBe(true);
  });

  it("does not hard-exclude on package mismatch (score 0 on that dim)", () => {
    const result = scoreSupplyCustomerMatch(baseSupply, {
      ...baseCustomer,
      packageTag: "FORWARD",
    });
    expect(result.breakdown.packageTag).toBe(0);
    expect(result.score).toBeGreaterThan(0);
  });
});

describe("rankMatchHits", () => {
  it("orders by score desc then id, respects topN", () => {
    const ranked = rankMatchHits(
      [
        { id: "b", score: 10 },
        { id: "a", score: 10 },
        { id: "c", score: 50 },
        { id: "d", score: 1 },
      ],
      3,
    );
    expect(ranked.map((r) => r.id)).toEqual(["c", "a", "b"]);
  });
});
