import { describe, expect, it } from "vitest";
import { emptyFieldLexicon, mergeFieldLexicon } from "@/lib/trading/fieldLexicon";
import { titleFromIntakeSuggestion } from "./applyIntakeSuggestion";
import {
  fillIntakeFromText,
  mapIntakeWithLexicon,
  mergeIntakeSuggestions,
} from "./intakeFill";

describe("mapIntakeWithLexicon", () => {
  const lexicon = mergeFieldLexicon(emptyFieldLexicon(), {
    brands: ["NVIDIA", "Dell"],
    models: ["H100-80G", "A100-40G"],
    nicLabels: ["3T", "4T"],
  });

  it("maps package tag brand model nic locations from text", () => {
    const s = mapIntakeWithLexicon(
      "现货 NVIDIA H100-80G 内存 3T 深圳 TT 报价：18 CNY MOQ：2",
      lexicon,
    );
    expect(s.packageTag).toBe("SPOT");
    expect(s.brand).toBe("NVIDIA");
    expect(s.model).toBe("H100-80G");
    expect(s.nicLabel).toBe("3T");
    expect(s.tradeLocations).toContain("国内");
    expect(s.paymentMethods).toContain("TT");
    expect(s.quoteMin).toBe(18);
    expect(s.moq).toBe(2);
    expect(s.currency).toBe("CNY");
  });

  it("maps legacy T3 memory label to 3T", () => {
    const s = mapIntakeWithLexicon("期货 Dell T3 香港", lexicon);
    expect(s.nicLabel).toBe("3T");
  });

  it("maps sample paste: 预付/LC payment methods + labeled fields + title inputs", () => {
    const sample = [
      "品牌=超微Supermicro",
      "型號=B300",
      "內存=3T",
      "期貨",
      "512+",
      "Mow = 32",
      "成本價=1400-1700（萬）",
      "貨幣=CNY",
      "支付方式 = 预付/LC",
      "備註=2026/12月1日 起新价格，之前的报价作废。",
      "信用证反保2%",
    ].join("\n");

    const s = mapIntakeWithLexicon(sample, lexicon);
    expect(s.packageTag).toBe("FORWARD");
    expect(s.brand).toBe("超微Supermicro");
    expect(s.model).toBe("B300");
    expect(s.nicLabel).toBe("3T");
    expect(s.quantityAvailable).toBe(512);
    expect(s.moq).toBe(32);
    expect(s.costMin).toBe(1400);
    expect(s.costMax).toBe(1700);
    expect(s.currency).toBe("CNY");
    expect(s.paymentMethods).toEqual(expect.arrayContaining(["预付", "LC"]));
    expect(s.templateNote).toMatch(/2026\/12/);
    expect(titleFromIntakeSuggestion(s)).toContain("期货");
    expect(titleFromIntakeSuggestion(s)).toContain("超微Supermicro");
    expect(titleFromIntakeSuggestion(s)).toContain("B300");
    expect(titleFromIntakeSuggestion(s)).toContain("3T");
  });
});

describe("mergeIntakeSuggestions", () => {
  it("unions payment methods and fills gaps from lexicon fallback", () => {
    const merged = mergeIntakeSuggestions(
      {
        brand: "AI Brand",
        paymentMethods: ["信用证"],
      },
      {
        brand: "Lex Brand",
        model: "B300",
        paymentMethods: ["预付", "LC"],
        nicLabel: "3T",
      },
    );
    expect(merged.brand).toBe("AI Brand");
    expect(merged.model).toBe("B300");
    expect(merged.nicLabel).toBe("3T");
    expect(merged.paymentMethods).toEqual(
      expect.arrayContaining(["预付", "LC"]),
    );
  });
});

describe("fillIntakeFromText", () => {
  it("falls back to lexicon when OpenRouter missing", async () => {
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    const result = await fillIntakeFromText({
      kind: "supply",
      rawText: "期货 Dell 香港 LC",
      lexicon: mergeFieldLexicon(emptyFieldLexicon(), {
        brands: ["Dell"],
      }),
    });
    expect(result.usedLexiconFallback).toBe(true);
    expect(result.suggestion.packageTag).toBe("FORWARD");
    expect(result.suggestion.brand).toBe("Dell");
    if (prev) process.env.OPENROUTER_API_KEY = prev;
  });
});
