import { describe, expect, it } from "vitest";
import { buildAutoTitle } from "./autoTitle";

describe("buildAutoTitle", () => {
  it("puts package tag first then product locations quote", () => {
    expect(
      buildAutoTitle({
        packageTag: "SPOT",
        brand: "NVIDIA",
        model: "H100-80G",
        nicLabel: "T3",
        tradeLocations: ["深圳", "香港"],
        quote: 180000,
        currency: "CNY",
      }),
    ).toBe("现货 · NVIDIA H100-80G T3 · 深圳/香港 · 180000 CNY");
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
