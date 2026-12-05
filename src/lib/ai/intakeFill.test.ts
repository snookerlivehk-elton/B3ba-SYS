import { describe, expect, it } from "vitest";
import { emptyFieldLexicon, mergeFieldLexicon } from "@/lib/trading/fieldLexicon";
import { titleFromIntakeSuggestion } from "./applyIntakeSuggestion";
import {
  fillIntakeFromText,
  mapIntakeWithLexicon,
  mergeIntakeSuggestions,
  normalizeSuggestion,
  parseWanUnitAmount,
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

  it("keeps labeled cost/quote wan units (no ×10000) for w/W/万 forms", () => {
    expect(
      mapIntakeWithLexicon("成本價=1400w", lexicon).costMin,
    ).toBe(1400);
    expect(
      mapIntakeWithLexicon("成本=1700W", lexicon).costMin,
    ).toBe(1700);
    expect(
      mapIntakeWithLexicon("成本价：1400 万", lexicon).costMin,
    ).toBe(1400);
    expect(
      mapIntakeWithLexicon("价格：1400 w", lexicon).quoteMin,
    ).toBe(1400);
    expect(
      mapIntakeWithLexicon("报价=1400-1700（萬）", lexicon),
    ).toMatchObject({ quoteMin: 1400, quoteMax: 1700 });
  });

  it("parses free-text wan amounts without labels into cost range", () => {
    expect(mapIntakeWithLexicon("盘面 1400-1700（萬） CNY", lexicon)).toMatchObject(
      { costMin: 1400, costMax: 1700 },
    );
    expect(mapIntakeWithLexicon("现货 1400w / 1700W 香港", lexicon)).toMatchObject(
      { costMin: 1400, costMax: 1700 },
    );
  });
});

describe("parseWanUnitAmount", () => {
  it("strips w/W/万/萬 and never multiplies by 10000", () => {
    expect(parseWanUnitAmount("1400w")).toBe(1400);
    expect(parseWanUnitAmount("1700W")).toBe(1700);
    expect(parseWanUnitAmount("1400 万")).toBe(1400);
    expect(parseWanUnitAmount("1700（萬）")).toBe(1700);
    expect(parseWanUnitAmount("1400")).toBe(1400);
  });

  it("undoes AI yuan expansion back to wan", () => {
    expect(parseWanUnitAmount(14_000_000)).toBe(1400);
    expect(parseWanUnitAmount("14000000")).toBe(1400);
    expect(parseWanUnitAmount(18)).toBe(18);
  });
});

describe("normalizeSuggestion wan prices", () => {
  it("parses AI JSON string/number cost/quote as wan units", () => {
    const s = normalizeSuggestion({
      costMin: "1400w",
      costMax: "1700W",
      quoteMin: "1400 万",
      quoteMax: "1700（萬）",
    });
    expect(s.costMin).toBe(1400);
    expect(s.costMax).toBe(1700);
    expect(s.quoteMin).toBe(1400);
    expect(s.quoteMax).toBe(1700);
  });

  it("coerces absolute-yuan AI numbers back to wan", () => {
    const s = normalizeSuggestion({
      costMin: 14_000_000,
      costMax: 17_000_000,
      quote: 14_000_000,
    });
    expect(s.costMin).toBe(1400);
    expect(s.costMax).toBe(1700);
    expect(s.quoteMin).toBe(1400);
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

  it("prefers lexicon wan when AI expanded the same figures to yuan", () => {
    const merged = mergeIntakeSuggestions(
      { costMin: 14_000_000, costMax: 17_000_000 },
      { costMin: 1400, costMax: 1700 },
    );
    expect(merged.costMin).toBe(1400);
    expect(merged.costMax).toBe(1700);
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
