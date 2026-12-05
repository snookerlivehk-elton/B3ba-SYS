"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import {
  clearSessionCookie,
  createSessionToken,
  setSessionCookie,
} from "@/lib/auth/session";
import {
  checkLoginAllowed,
  clearLoginFailures,
  loginRateLimitKey,
  recordLoginFailure,
} from "@/lib/auth/loginRateLimit";

export type AuthActionState = {
  error?: string;
};

async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = h.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export async function loginAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    return { error: "请输入邮箱和密码" };
  }

  const ip = await clientIp();
  const rateKey = loginRateLimitKey(ip, email);
  const gate = checkLoginAllowed(rateKey);
  if (!gate.ok) {
    return {
      error: `尝试过多，请 ${gate.retryAfterSec} 秒后再试`,
    };
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
    const after = recordLoginFailure(rateKey);
    if (!after.ok) {
      return {
        error: `尝试过多，请 ${after.retryAfterSec} 秒后再试`,
      };
    }
    return { error: "邮箱或密码不正确" };
  }

  clearLoginFailures(rateKey);

  const token = await createSessionToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    canEdit: user.canEdit,
  });
  await setSessionCookie(token);
  redirect("/");
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/login");
}
