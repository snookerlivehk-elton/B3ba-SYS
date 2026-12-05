import { describe, expect, it } from "vitest";
import { emptyFieldLexicon, mergeFieldLexicon } from "@/lib/trading/fieldLexicon";
import { fillIntakeFromText, mapIntakeWithLexicon } from "./intakeFill";

describe("mapIntakeWithLexicon", () => {
  const lexicon = mergeFieldLexicon(emptyFieldLexicon(), {
    brands: ["NVIDIA", "Dell"],
    models: ["H100-80G", "A100-40G"],
    nicLabels: ["3T", "4T"],
  });

  it("maps package tag brand model nic locations from text", () => {
    const s = mapIntakeWithLexicon(
      "现货 NVIDIA H100-80G 内存 3T 深圳 TT 报价：180000 CNY MOQ：2",
      lexicon,
    );
    expect(s.packageTag).toBe("SPOT");
    expect(s.brand).toBe("NVIDIA");
    expect(s.model).toBe("H100-80G");
    expect(s.nicLabel).toBe("3T");
    expect(s.tradeLocations).toContain("国内");
    expect(s.paymentMethods).toContain("TT");
    expect(s.quote).toBe(180000);
    expect(s.moq).toBe(2);
    expect(s.currency).toBe("CNY");
  });

  it("maps legacy T3 memory label to 3T", () => {
    const s = mapIntakeWithLexicon("期货 Dell T3 香港", lexicon);
    expect(s.nicLabel).toBe("3T");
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
