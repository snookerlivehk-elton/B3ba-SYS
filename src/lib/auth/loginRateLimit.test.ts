import { describe, expect, it, beforeEach } from "vitest";
import {
  __resetLoginRateLimitStoreForTests,
  checkLoginAllowed,
  clearLoginFailures,
  loginRateLimitKey,
  recordLoginFailure,
} from "./loginRateLimit";

const cfg = { windowMs: 60_000, maxAttempts: 3, lockMs: 120_000 };

describe("loginRateLimit", () => {
  beforeEach(() => {
    __resetLoginRateLimitStoreForTests();
  });

  it("builds stable keys", () => {
    expect(loginRateLimitKey("1.2.3.4", "A@Demo")).toBe("1.2.3.4|a@demo");
  });

  it("allows until maxAttempts then locks", () => {
    const key = "ip|user@x.com";
    const t0 = 1_000_000;
    expect(recordLoginFailure(key, t0, cfg).ok).toBe(true);
    expect(recordLoginFailure(key, t0 + 1, cfg).ok).toBe(true);
    const locked = recordLoginFailure(key, t0 + 2, cfg);
    expect(locked.ok).toBe(false);
    if (!locked.ok) {
      expect(locked.reason).toBe("locked");
      expect(locked.retryAfterSec).toBeGreaterThan(0);
    }
    const blocked = checkLoginAllowed(key, t0 + 3, cfg);
    expect(blocked.ok).toBe(false);
  });

  it("clears on success path", () => {
    const key = "ip|ok@x.com";
    recordLoginFailure(key, 1_000_000, cfg);
    clearLoginFailures(key);
    expect(checkLoginAllowed(key, 1_000_001, cfg).ok).toBe(true);
  });
});
