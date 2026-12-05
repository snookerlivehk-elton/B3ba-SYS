import { describe, expect, it } from "vitest";
import {
  DEFAULT_PAYMENT_METHOD_CODES,
  extractPaymentMethodsFromText,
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

  it("maps 简繁 / LC label synonyms onto TradeTermDict codes", () => {
    expect(
      mapLegacyPaymentMethods(["預付", "信用证", "信用證", "L/C", "电汇", "T/T"]),
    ).toEqual(["预付", "LC", "TT"]);
  });

  it("extracts payment methods from paste with 预付/LC and 信用证", () => {
    const text = [
      "支付方式 = 预付/LC",
      "预付30%  反保30%",
      "信用证反保2%（先信用证后保）",
    ].join("\n");
    const codes = extractPaymentMethodsFromText(text);
    expect(codes).toContain("预付");
    expect(codes).toContain("LC");
  });

  it("extracts 預付 traditional and SBLC synonyms", () => {
    const codes = extractPaymentMethodsFromText(
      "付款方式：預付、备用信用证、T/T",
    );
    expect(codes).toEqual(expect.arrayContaining(["预付", "SBLC", "TT"]));
  });
});
