import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import type { AppRole } from "@prisma/client";
import type { SessionPayload, TradingContext } from "./types";

const COOKIE_NAME = process.env.SESSION_COOKIE_NAME || "b3ba_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be set to a long random string");
  }
  return new TextEncoder().encode(secret);
}

export function getSessionCookieName() {
  return COOKIE_NAME;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    role: payload.role,
    name: payload.name,
    canEdit: payload.canEdit,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());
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

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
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
  return verifySessionToken(token);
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
