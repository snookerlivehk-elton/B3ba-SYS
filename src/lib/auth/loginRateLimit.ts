/**
 * In-memory login rate limit / lockout.
 * Keyed by IP + email. Suitable for single-node ECS; multi-instance needs Redis.
 */

export type LoginRateLimitConfig = {
  /** Sliding window for counting failures. */
  windowMs: number;
  /** Failures allowed inside the window before lock. */
  maxAttempts: number;
  /** Lock duration after exceeding maxAttempts. */
  lockMs: number;
};

export type LoginRateLimitDecision =
  | { ok: true }
  | { ok: false; retryAfterSec: number; reason: "locked" | "rate_limited" };

type Bucket = {
  fails: number;
  windowStart: number;
  lockedUntil: number;
};

const DEFAULT_CONFIG: LoginRateLimitConfig = {
  windowMs: 15 * 60 * 1000,
  maxAttempts: 8,
  lockMs: 15 * 60 * 1000,
};

const buckets = new Map<string, Bucket>();

function readConfig(): LoginRateLimitConfig {
  const windowMs = Number(process.env.LOGIN_RATE_WINDOW_MS);
  const maxAttempts = Number(process.env.LOGIN_RATE_MAX_ATTEMPTS);
  const lockMs = Number(process.env.LOGIN_RATE_LOCK_MS);
  return {
    windowMs:
      Number.isFinite(windowMs) && windowMs >= 60_000
        ? windowMs
        : DEFAULT_CONFIG.windowMs,
    maxAttempts:
      Number.isFinite(maxAttempts) && maxAttempts >= 3
        ? Math.floor(maxAttempts)
        : DEFAULT_CONFIG.maxAttempts,
    lockMs:
      Number.isFinite(lockMs) && lockMs >= 60_000
        ? lockMs
        : DEFAULT_CONFIG.lockMs,
  };
}

export function loginRateLimitKey(ip: string, email: string): string {
  const safeIp = (ip || "unknown").trim() || "unknown";
  const safeEmail = (email || "").trim().toLowerCase() || "unknown";
  return `${safeIp}|${safeEmail}`;
}

function getBucket(key: string): Bucket {
  let b = buckets.get(key);
  if (!b) {
    b = { fails: 0, windowStart: Date.now(), lockedUntil: 0 };
    buckets.set(key, b);
  }
  return b;
}

/** Pure check — does not mutate. */
export function checkLoginAllowed(
  key: string,
  now = Date.now(),
  config = readConfig(),
): LoginRateLimitDecision {
  const b = buckets.get(key);
  if (!b) return { ok: true };

  if (b.lockedUntil > now) {
    return {
      ok: false,
      reason: "locked",
      retryAfterSec: Math.max(1, Math.ceil((b.lockedUntil - now) / 1000)),
    };
  }

  if (now - b.windowStart > config.windowMs) {
    return { ok: true };
  }

  if (b.fails >= config.maxAttempts) {
    return {
      ok: false,
      reason: "rate_limited",
      retryAfterSec: Math.max(
        1,
        Math.ceil((b.windowStart + config.windowMs - now) / 1000),
      ),
    };
  }

  return { ok: true };
}

export function recordLoginFailure(
  key: string,
  now = Date.now(),
  config = readConfig(),
): LoginRateLimitDecision {
  const b = getBucket(key);

  if (b.lockedUntil > now) {
    return {
      ok: false,
      reason: "locked",
      retryAfterSec: Math.max(1, Math.ceil((b.lockedUntil - now) / 1000)),
    };
  }

  if (now - b.windowStart > config.windowMs) {
    b.windowStart = now;
    b.fails = 0;
  }

  b.fails += 1;

  if (b.fails >= config.maxAttempts) {
    b.lockedUntil = now + config.lockMs;
    return {
      ok: false,
      reason: "locked",
      retryAfterSec: Math.max(1, Math.ceil(config.lockMs / 1000)),
    };
  }

  return { ok: true };
}

export function clearLoginFailures(key: string): void {
  buckets.delete(key);
}

/** Test helper — wipe all buckets. */
export function __resetLoginRateLimitStoreForTests(): void {
  buckets.clear();
}
