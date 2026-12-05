import { describe, expect, it } from "vitest";
import {
  formatPriceRangeWan,
  supplyValuesFromForm,
  supplyValuesFromFormData,
} from "./supplyFields";

describe("formatPriceRangeWan", () => {
  it("returns null when both ends empty", () => {
    expect(formatPriceRangeWan(null, null)).toBeNull();
    expect(formatPriceRangeWan(undefined, undefined, "CNY")).toBeNull();
  });

  it("formats a true range with en dash", () => {
    expect(formatPriceRangeWan(16, 18, "CNY")).toBe("16 – 18 万 CNY");
  });

  it("formats equal min/max as a single value", () => {
    expect(formatPriceRangeWan(18, 18)).toBe("18 万");
    expect(formatPriceRangeWan(18, 18, "USD")).toBe("18 万 USD");
  });

  it("formats only-min or only-max as a single value (no 起/至)", () => {
    expect(formatPriceRangeWan(18, null, "CNY")).toBe("18 万 CNY");
    expect(formatPriceRangeWan(null, 19, "CNY")).toBe("19 万 CNY");
  });
});

describe("supplyValuesFromForm legacy single cost/quote", () => {
  it("maps legacy cost/quote form keys into mins", () => {
    const fd = new FormData();
    fd.set("partyId", "p1");
    fd.set("packageTag", "SPOT");
    fd.set("cost", "16");
    fd.set("quote", "18");
    fd.set("offlineCollect", "Y");
    const values = supplyValuesFromFormData(fd, "CURRENT");
    expect(values.costMin).toBe(16);
    expect(values.costMax).toBeNull();
    expect(values.quoteMin).toBe(18);
    expect(values.quoteMax).toBeNull();
    expect(values.offlineCollect).toBe(true);
  });

  it("keeps independent min/max when both provided", () => {
    const values = supplyValuesFromForm({
      partyId: "p1",
      status: "CURRENT",
      costMin: "16",
      costMax: "17",
      quoteMin: "18",
      quoteMax: "19",
      offlineCollect: "N",
    });
    expect(values.costMin).toBe(16);
    expect(values.costMax).toBe(17);
    expect(values.quoteMin).toBe(18);
    expect(values.quoteMax).toBe(19);
    expect(values.offlineCollect).toBe(false);
  });

  it("parses offlineCollect Y/N case-insensitively", () => {
    expect(
      supplyValuesFromForm({
        partyId: "p1",
        status: "CURRENT",
        offlineCollect: "Y",
      }).offlineCollect,
    ).toBe(true);
    expect(
      supplyValuesFromForm({
        partyId: "p1",
        status: "CURRENT",
        offlineCollect: "n",
      }).offlineCollect,
    ).toBe(false);
  });
});
