import { describe, expect, it } from "vitest";
import {
  parsePartyReturnContext,
  partyBackLink,
  partyDetailHref,
  partyTimelineHref,
} from "./partyReturnNav";

describe("partyReturnNav", () => {
  it("parses supply/customer return context", () => {
    expect(
      parsePartyReturnContext({ from: "supply", fromId: "s1" }),
    ).toEqual({ from: "supply", fromId: "s1" });
    expect(
      parsePartyReturnContext({ from: "customer", fromId: " c2 " }),
    ).toEqual({ from: "customer", fromId: "c2" });
  });

  it("rejects invalid or incomplete return context", () => {
    expect(parsePartyReturnContext({})).toBeNull();
    expect(parsePartyReturnContext({ from: "supply" })).toBeNull();
    expect(parsePartyReturnContext({ from: "deal", fromId: "x" })).toBeNull();
    expect(parsePartyReturnContext({ from: "supply", fromId: "  " })).toBeNull();
  });

  it("builds party detail href with optional return query", () => {
    expect(partyDetailHref("p1")).toBe("/parties/p1");
    expect(
      partyDetailHref("p1", { from: "supply", fromId: "s9" }),
    ).toBe("/parties/p1?from=supply&fromId=s9");
  });

  it("builds timeline href preserving return context and page", () => {
    expect(partyTimelineHref("p1")).toBe("/parties/p1/timeline");
    expect(
      partyTimelineHref("p1", {
        page: 2,
        returnCtx: { from: "customer", fromId: "c3" },
      }),
    ).toBe("/parties/p1/timeline?from=customer&fromId=c3&page=2");
    expect(
      partyTimelineHref("p1", {
        page: 1,
        returnCtx: { from: "customer", fromId: "c3" },
      }),
    ).toBe("/parties/p1/timeline?from=customer&fromId=c3");
  });

  it("resolves back link to referrer or list fallback", () => {
    expect(partyBackLink({ from: "supply", fromId: "s1" })).toEqual({
      href: "/supplies/s1",
      label: "← 返回货源",
    });
    expect(partyBackLink({ from: "customer", fromId: "c1" })).toEqual({
      href: "/customers/c1",
      label: "← 返回客源",
    });
    expect(partyBackLink(null)).toEqual({
      href: "/parties",
      label: "← 返回列表",
    });
  });
});
