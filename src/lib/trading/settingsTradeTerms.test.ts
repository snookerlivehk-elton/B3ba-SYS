import { describe, expect, it } from "vitest";
import {
  DEFAULT_PAYMENT_METHOD_CODES,
  mapLegacyPaymentMethods,
  normalizeTradeTermCode,
  tradeTermValuesFromForm,
  validateTradeTermCode,
} from "./settingsTradeTerms";

function fd(entries: Record<string, string>): FormData {
  const form = new FormData();
  for (const [k, v] of Object.entries(entries)) form.set(k, v);
  return form;
}

describe("settingsTradeTerms", () => {
  it("defaults to locked payment-method codes", () => {
    expect(DEFAULT_PAYMENT_METHOD_CODES).toEqual([
      "LC",
      "SBLC",
      "TT",
      "COD",
      "预付",
      "共管",
      "本票",
      "USDT",
    ]);
  });

  it("normalizes ASCII codes to uppercase and keeps CJK", () => {
    expect(normalizeTradeTermCode(" lc ")).toBe("LC");
    expect(normalizeTradeTermCode("预付")).toBe("预付");
    expect(validateTradeTermCode("")).toMatch(/条款/);
    expect(validateTradeTermCode("LC")).toBeNull();
    expect(validateTradeTermCode("预付")).toBeNull();
  });

  it("parses add-term form", () => {
    const result = tradeTermValuesFromForm(
      fd({ code: "sblc", labelZh: "备用信用证", labelEn: "Standby LC" }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.values).toEqual({
        code: "SBLC",
        labelZh: "备用信用证",
        labelEn: "Standby LC",
      });
    }
  });

  it("maps legacy WeChat/Alipay/cash stubs", () => {
    expect(mapLegacyPaymentMethods(["现金", "微信", "TT", "PREPAID"])).toEqual([
      "COD",
      "TT",
      "预付",
    ]);
  });
});
