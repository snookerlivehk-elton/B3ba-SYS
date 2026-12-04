import type { AppRole } from "@prisma/client";

export type UserFormValues = {
  email: string;
  name: string | null;
  role: AppRole;
  canEdit: boolean;
  isActive: boolean;
  password: string | null;
};

/** Allow seed-style `admin@demo` as well as normal `user@example.com`. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+$/;

export function normalizeEmail(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toLowerCase();
}

export function normalizeOptionalName(raw: unknown): string | null {
  const value = String(raw ?? "").trim();
  return value ? value : null;
}

export function parseAppRole(raw: unknown): AppRole | null {
  const value = String(raw ?? "").trim();
  if (value === "SYS_ADMIN" || value === "USER") return value;
  return null;
}

/** Checkbox: present / "on" / "true" / "1" → true */
export function parseCheckbox(raw: unknown, fallback = false): boolean {
  if (raw == null || raw === "") return fallback;
  const value = String(raw).trim().toLowerCase();
  return value === "on" || value === "true" || value === "1" || value === "yes";
}

export function validatePassword(
  plain: string,
  opts: { required: boolean },
): string | null {
  const value = plain.trim();
  if (!value) {
    return opts.required ? "请设定密码" : null;
  }
  if (value.length < 8) return "密码至少 8 位";
  return null;
}

export function validateEmail(email: string): string | null {
  if (!email) return "请填写邮箱";
  if (!EMAIL_RE.test(email)) return "邮箱格式不正确";
  return null;
}

export function userValuesFromForm(
  formData: FormData,
  opts: { passwordRequired: boolean },
): { ok: true; values: UserFormValues } | { ok: false; error: string } {
  const email = normalizeEmail(formData.get("email"));
  const emailError = validateEmail(email);
  if (emailError) return { ok: false, error: emailError };

  const role = parseAppRole(formData.get("role"));
  if (!role) return { ok: false, error: "请选择角色：SYS_ADMIN 或 USER" };

  const passwordRaw = String(formData.get("password") || "");
  const passwordError = validatePassword(passwordRaw, {
    required: opts.passwordRequired,
  });
  if (passwordError) return { ok: false, error: passwordError };

  return {
    ok: true,
    values: {
      email,
      name: normalizeOptionalName(formData.get("name")),
      role,
      // Unchecked HTML checkboxes omit the field → false
      canEdit: parseCheckbox(formData.get("canEdit"), false),
      isActive: parseCheckbox(formData.get("isActive"), false),
      password: passwordRaw.trim() ? passwordRaw : null,
    },
  };
}

/**
 * Guardrails when an admin edits a user (including self).
 * Pure: callers pass counts / identity.
 */
export function assertSafeUserUpdate(args: {
  actorUserId: string;
  targetUserId: string;
  previousRole: AppRole;
  nextRole: AppRole;
  nextIsActive: boolean;
  sysAdminCount: number;
}): string | null {
  const isSelf = args.actorUserId === args.targetUserId;

  if (isSelf && args.nextRole !== "SYS_ADMIN") {
    return "不能取消自己的系统管理员角色";
  }
  if (isSelf && !args.nextIsActive) {
    return "不能停用自己的帐号";
  }
  if (
    args.previousRole === "SYS_ADMIN" &&
    args.nextRole !== "SYS_ADMIN" &&
    args.sysAdminCount <= 1
  ) {
    return "至少保留一位系统管理员";
  }
  if (
    args.previousRole === "SYS_ADMIN" &&
    !args.nextIsActive &&
    args.sysAdminCount <= 1
  ) {
    return "不能停用最后一位系统管理员";
  }
  return null;
}
