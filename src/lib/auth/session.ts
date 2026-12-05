import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import type { AppRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { SessionPayload, TradingContext } from "./types";

const COOKIE_NAME = process.env.SESSION_COOKIE_NAME || "b3ba_session";

/** ~10y persistent cookie ceiling when sessions are configured not to expire. */
export const PERSISTENT_SESSION_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 * 10;

/**
 * Session lifetime in seconds.
 * `0` (default) = no JWT expiry; cookie kept for PERSISTENT_SESSION_COOKIE_MAX_AGE
 * so internal users stay signed in until they log out (or the account is disabled).
 */
export function resolveSessionTtlSeconds(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = env.SESSION_TTL_SECONDS;
  if (raw == null || String(raw).trim() === "") return 0;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function getSecretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be set to a long random string");
  }
  return new TextEncoder().encode(secret);
}

/** Cookie Secure flag. Override with SESSION_COOKIE_SECURE=true|false (HTTP deploy). */
export function resolveSessionCookieSecure(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const raw = env.SESSION_COOKIE_SECURE?.trim().toLowerCase();
  if (raw === "true" || raw === "1" || raw === "yes") return true;
  if (raw === "false" || raw === "0" || raw === "no") return false;
  return env.NODE_ENV === "production";
}

export function getSessionCookieName() {
  return COOKIE_NAME;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  const ttl = resolveSessionTtlSeconds();
  let builder = new SignJWT({
    email: payload.email,
    role: payload.role,
    name: payload.name,
    canEdit: payload.canEdit,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt();

  // Only attach exp when a positive TTL is configured.
  if (ttl > 0) {
    builder = builder.setExpirationTime(`${ttl}s`);
  }

  return builder.sign(getSecretKey());
}

export async function verifySessionToken(
  token: string,
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || typeof payload.email !== "string") return null;
    return {
      userId: payload.sub,
      email: payload.email,
      role: payload.role as AppRole,
      name: (payload.name as string | null) ?? null,
      canEdit: payload.canEdit !== false,
    };
  } catch {
    return null;
  }
}

/**
 * Re-load user from DB so disable / role / canEdit changes apply immediately.
 * JWT only proves possession of a signed session; claims are not trusted stale.
 */
export async function hydrateSessionFromDb(
  tokenPayload: SessionPayload,
): Promise<SessionPayload | null> {
  const user = await prisma.user.findUnique({
    where: { id: tokenPayload.userId },
    select: {
      id: true,
      email: true,
      role: true,
      name: true,
      canEdit: true,
      isActive: true,
    },
  });
  if (!user || !user.isActive) return null;
  return {
    userId: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    canEdit: user.canEdit,
  };
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  const ttl = resolveSessionTtlSeconds();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: resolveSessionCookieSecure(),
    path: "/",
    maxAge: ttl > 0 ? ttl : PERSISTENT_SESSION_COOKIE_MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

export async function getSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const verified = await verifySessionToken(token);
  if (!verified) return null;
  return hydrateSessionFromDb(verified);
}

export function toTradingContext(session: SessionPayload): TradingContext {
  return {
    userId: session.userId,
    email: session.email,
    name: session.name,
    role: session.role,
    isSysAdmin: session.role === "SYS_ADMIN",
    canEdit: session.canEdit,
    tradingActive: true,
  };
}

export async function getTradingContext(): Promise<TradingContext | null> {
  const session = await getSession();
  if (!session) return null;
  return toTradingContext(session);
}
