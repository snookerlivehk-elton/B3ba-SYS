import { describe, expect, it } from "vitest";
import {
  currenciesFromLegacy,
  formatCurrencies,
  normalizeCurrencies,
  primaryCurrency,
} from "./currencies";

describe("currencies helpers", () => {
  it("defaults empty to CNY", () => {
    expect(normalizeCurrencies([])).toEqual(["CNY"]);
    expect(normalizeCurrencies(null)).toEqual(["CNY"]);
  });

  it("uppercases and dedupes", () => {
    expect(normalizeCurrencies(["cny", "USD", "CNY"])).toEqual(["CNY", "USD"]);
  });

  it("migrates legacy single currency", () => {
    expect(currenciesFromLegacy(undefined, "hkd")).toEqual(["HKD"]);
    expect(currenciesFromLegacy(["USD", "CNY"], "HKD")).toEqual([
      "USD",
      "CNY",
    ]);
  });

  it("formats and picks primary", () => {
    expect(formatCurrencies(["CNY", "USD"])).toBe("CNY、USD");
    expect(primaryCurrency(["USD", "CNY"])).toBe("USD");
  });
});
