import { describe, expect, it } from "vitest";
import {
  assertSafeUserUpdate,
  normalizeEmail,
  parseAppRole,
  parseCheckbox,
  userValuesFromForm,
  validateEmail,
  validatePassword,
} from "./settingsUsers";

function fd(entries: Record<string, string>): FormData {
  const form = new FormData();
  for (const [k, v] of Object.entries(entries)) form.set(k, v);
  return form;
}

describe("settingsUsers validation", () => {
  it("normalizes email and validates format", () => {
    expect(normalizeEmail("  Admin@Demo  ")).toBe("admin@demo");
    expect(validateEmail("")).toMatch(/邮箱/);
    expect(validateEmail("bad")).toMatch(/格式/);
    expect(validateEmail("ok@demo.com")).toBeNull();
  });

  it("parses role and checkboxes", () => {
    expect(parseAppRole("SYS_ADMIN")).toBe("SYS_ADMIN");
    expect(parseAppRole("USER")).toBe("USER");
    expect(parseAppRole("boss")).toBeNull();
    expect(parseCheckbox("on", false)).toBe(true);
    expect(parseCheckbox(null, true)).toBe(true);
    expect(parseCheckbox(null, false)).toBe(false);
    // Empty string is treated as absent → fallback (form checkboxes omit when unchecked)
    expect(parseCheckbox("", false)).toBe(false);
  });

  it("requires password on create; optional on update with min length", () => {
    expect(validatePassword("", { required: true })).toMatch(/密码/);
    expect(validatePassword("", { required: false })).toBeNull();
    expect(validatePassword("short", { required: true })).toMatch(/8/);
    expect(validatePassword("demo-pass-change-me", { required: true })).toBeNull();
  });

  it("parses create form values", () => {
    const result = userValuesFromForm(
      fd({
        email: "New@Demo",
        name: "新人",
        role: "USER",
        canEdit: "on",
        isActive: "on",
        password: "demo-pass-change-me",
      }),
      { passwordRequired: true },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.values.email).toBe("new@demo");
      expect(result.values.canEdit).toBe(true);
      expect(result.values.password).toBe("demo-pass-change-me");
    }
  });

  it("allows update without password", () => {
    const result = userValuesFromForm(
      fd({
        email: "user-a@demo",
        name: "A",
        role: "USER",
        // canEdit / isActive unchecked → false
        password: "",
      }),
      { passwordRequired: false },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.values.canEdit).toBe(false);
      expect(result.values.isActive).toBe(false);
      expect(result.values.password).toBeNull();
    }
  });
});

describe("assertSafeUserUpdate (admin-only safety)", () => {
  it("blocks self demotion / self deactivate / last admin demotion", () => {
    expect(
      assertSafeUserUpdate({
        actorUserId: "admin",
        targetUserId: "admin",
        previousRole: "SYS_ADMIN",
        nextRole: "USER",
        nextIsActive: true,
        sysAdminCount: 2,
      }),
    ).toMatch(/自己的系统管理员/);

    expect(
      assertSafeUserUpdate({
        actorUserId: "admin",
        targetUserId: "admin",
        previousRole: "SYS_ADMIN",
        nextRole: "SYS_ADMIN",
        nextIsActive: false,
        sysAdminCount: 1,
      }),
    ).toMatch(/停用自己/);

    expect(
      assertSafeUserUpdate({
        actorUserId: "admin",
        targetUserId: "other-admin",
        previousRole: "SYS_ADMIN",
        nextRole: "USER",
        nextIsActive: true,
        sysAdminCount: 1,
      }),
    ).toMatch(/至少保留一位/);
  });

  it("allows demoting another admin when more than one remains", () => {
    expect(
      assertSafeUserUpdate({
        actorUserId: "admin",
        targetUserId: "other-admin",
        previousRole: "SYS_ADMIN",
        nextRole: "USER",
        nextIsActive: true,
        sysAdminCount: 2,
      }),
    ).toBeNull();
  });
});
