import { describe, expect, it } from "vitest";
import { resolveSessionCookieSecure } from "./session";

describe("resolveSessionCookieSecure", () => {
  it("honors explicit SESSION_COOKIE_SECURE", () => {
    expect(
      resolveSessionCookieSecure({
        NODE_ENV: "production",
        SESSION_COOKIE_SECURE: "false",
      }),
    ).toBe(false);
    expect(
      resolveSessionCookieSecure({
        NODE_ENV: "development",
        SESSION_COOKIE_SECURE: "true",
      }),
    ).toBe(true);
  });

  it("defaults to NODE_ENV===production", () => {
    expect(resolveSessionCookieSecure({ NODE_ENV: "production" })).toBe(true);
    expect(resolveSessionCookieSecure({ NODE_ENV: "development" })).toBe(false);
  });
});
