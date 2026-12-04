import { describe, expect, it } from "vitest";
import {
  DEFAULT_CURRENCY_CODE,
  currencyValuesFromForm,
  normalizeCurrencyCode,
  validateCurrencyCode,
} from "./settingsCurrency";

function fd(entries: Record<string, string>): FormData {
  const form = new FormData();
  for (const [k, v] of Object.entries(entries)) form.set(k, v);
  return form;
}

describe("settingsCurrency", () => {
  it("defaults to CNY as system default code", () => {
    expect(DEFAULT_CURRENCY_CODE).toBe("CNY");
  });

  it("normalizes and validates codes", () => {
    expect(normalizeCurrencyCode(" usdt ")).toBe("USDT");
    expect(validateCurrencyCode("")).toMatch(/币种/);
    expect(validateCurrencyCode("$$")).toMatch(/3–8/);
    expect(validateCurrencyCode("CNY")).toBeNull();
    expect(validateCurrencyCode("USDT")).toBeNull();
  });

  it("parses add-currency form", () => {
    const result = currencyValuesFromForm(
      fd({ code: "eur", labelZh: "欧元", labelEn: "Euro" }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.values).toEqual({
        code: "EUR",
        labelZh: "欧元",
        labelEn: "Euro",
      });
    }
  });

  it("requires Chinese label", () => {
    const result = currencyValuesFromForm(fd({ code: "JPY", labelZh: "  " }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/中文/);
  });
});
