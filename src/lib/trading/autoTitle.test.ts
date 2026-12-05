import { describe, expect, it } from "vitest";
import { buildAutoTitle } from "./autoTitle";

describe("buildAutoTitle", () => {
  it("puts package tag first then product locations quote range in 万", () => {
    expect(
      buildAutoTitle({
        packageTag: "SPOT",
        brand: "NVIDIA",
        model: "H100-80G",
        nicLabel: "3T",
        tradeLocations: ["国内", "香港"],
        quoteMin: 18,
        quoteMax: 19,
        currency: "CNY",
      }),
    ).toBe("现货 · NVIDIA H100-80G 3T · 国内/香港 · 18 – 19 万 CNY");
  });

  it("formats single quote as 万 (no range wording)", () => {
    expect(
      buildAutoTitle({
        packageTag: "SPOT",
        brand: "NVIDIA",
        model: "H100",
        quoteMin: 18,
        currency: "CNY",
      }),
    ).toBe("现货 · NVIDIA H100 · 18 万 CNY");
  });

  it("formats equal min/max quote as single 万", () => {
    expect(
      buildAutoTitle({
        packageTag: "SPOT",
        brand: "NVIDIA",
        model: "H100",
        quoteMin: 18,
        quoteMax: 18,
        currency: "CNY",
      }),
    ).toBe("现货 · NVIDIA H100 · 18 万 CNY");
  });

  it("omits empty segments", () => {
    expect(
      buildAutoTitle({
        packageTag: "FORWARD",
        model: "A100",
      }),
    ).toBe("期货 · A100");
  });
});
