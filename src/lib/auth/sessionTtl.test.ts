import { describe, expect, it } from "vitest";
import { resolveSessionTtlSeconds } from "./session";

describe("resolveSessionTtlSeconds", () => {
  it("defaults to 0 (no expiry) when unset", () => {
    expect(resolveSessionTtlSeconds({})).toBe(0);
    expect(resolveSessionTtlSeconds({ SESSION_TTL_SECONDS: "" })).toBe(0);
  });

  it("parses positive TTL seconds", () => {
    expect(resolveSessionTtlSeconds({ SESSION_TTL_SECONDS: "3600" })).toBe(3600);
  });

  it("treats invalid values as 0", () => {
    expect(resolveSessionTtlSeconds({ SESSION_TTL_SECONDS: "-1" })).toBe(0);
    expect(resolveSessionTtlSeconds({ SESSION_TTL_SECONDS: "abc" })).toBe(0);
  });
});
