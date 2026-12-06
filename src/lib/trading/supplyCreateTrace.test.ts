import { describe, expect, it } from "vitest";
import { formatSupplyCreateTrace, summarizeSupplyForm } from "./supplyCreateTrace";

describe("supply create trace", () => {
  it("writes one JSON line with the step and request id", () => {
    const line = formatSupplyCreateTrace(
      { requestId: "req-1", step: "rejected_gate", hardFailures: ["G3"] },
      new Date("2026-12-06T16:00:00.000Z"),
    );
    expect(JSON.parse(line)).toEqual({
      ts: "2026-12-06T16:00:00.000Z",
      requestId: "req-1",
      step: "rejected_gate",
      hardFailures: ["G3"],
    });
  });

  it("clips long text and records file parts", () => {
    const form = new FormData();
    form.append("brand", "A".repeat(200));
    form.append("spec", new File(["hello"], "quote.pdf", { type: "application/pdf" }));
    expect(summarizeSupplyForm(form)).toEqual({
      brand: [`${"A".repeat(180)}…`],
      spec: ["[file quote.pdf 5b application/pdf]"],
    });
  });
});
