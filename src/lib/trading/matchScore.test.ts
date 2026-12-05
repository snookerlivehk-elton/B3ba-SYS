import { describe, expect, it } from "vitest";
import {
  MATCH_WEIGHTS,
  isAnyToken,
  rankMatchHits,
  scoreSupplyCustomerMatch,
} from "./matchScore";

describe("isAnyToken", () => {
  it("accepts ANY / 任意 / *", () => {
    expect(isAnyToken("ANY")).toBe(true);
    expect(isAnyToken("任意")).toBe(true);
    expect(isAnyToken("*")).toBe(true);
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
    currency: "CNY",
    offlineCollect: true,
  };

  const baseCustomer = {
    packageTag: "SPOT" as const,
    tradeLocations: ["香港"],
    brand: "NVIDIA",
    model: "H100-80G",
    nicLabel: "3T",
    paymentMethods: ["TT"],
    currency: "CNY",
    offlineCollect: true,
  };

  it("scores a strong align high", () => {
    const result = scoreSupplyCustomerMatch(baseSupply, baseCustomer);
    expect(result.score).toBeGreaterThan(70);
    expect(result.breakdown.packageTag).toBe(MATCH_WEIGHTS.packageTag);
    expect(result.breakdown.brand).toBe(MATCH_WEIGHTS.brand);
    expect(result.breakdown.model).toBe(MATCH_WEIGHTS.model);
    expect(result.breakdown.memory).toBe(MATCH_WEIGHTS.memory);
    expect(result.breakdown.currency).toBe(MATCH_WEIGHTS.currency);
    expect(result.breakdown.offlineCollect).toBe(
      MATCH_WEIGHTS.offlineAlignBothYes,
    );
    expect(result.breakdown.locations).toBeGreaterThan(0);
    expect(result.breakdown.payment).toBeGreaterThan(0);
  });

  it("treats customer ANY brand as full brand points", () => {
    const result = scoreSupplyCustomerMatch(baseSupply, {
      ...baseCustomer,
      brand: "ANY",
    });
    expect(result.breakdown.brand).toBe(MATCH_WEIGHTS.brand);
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
    // Still returned — not hard-excluded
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
