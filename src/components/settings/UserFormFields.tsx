import type { AppRole } from "@prisma/client";
import { roleLabel } from "@/lib/trading/permissions";

export type UserFormDefaults = {
  email?: string;
  name?: string | null;
  role?: AppRole;
  canEdit?: boolean;
  isActive?: boolean;
};

export function UserFormFields({
  defaults,
  passwordMode,
}: {
  defaults?: UserFormDefaults;
  /** create = required password; edit = optional reset */
  passwordMode: "create" | "edit";
}) {
  return (
    <>
      <label className="field">
        <span className="field__label">邮箱 *</span>
        <input
          name="email"
          type="email"
          required
          defaultValue={defaults?.email ?? ""}
          className="field__control"
          autoComplete="email"
          placeholder="user@demo"
        />
      </label>
      <label className="field">
        <span className="field__label">显示名称</span>
        <input
          name="name"
          defaultValue={defaults?.name ?? ""}
          className="field__control"
          autoComplete="name"
        />
      </label>
      <label className="field">
        <span className="field__label">角色 *</span>
        <select
          name="role"
          required
          defaultValue={defaults?.role ?? "USER"}
          className="field__control"
        >
          <option value="USER">{roleLabel("USER")}</option>
          <option value="SYS_ADMIN">{roleLabel("SYS_ADMIN")}</option>
        </select>
      </label>
      <label className="field field--check">
        <input
          type="checkbox"
          name="canEdit"
          value="on"
          defaultChecked={defaults?.canEdit ?? true}
        />
        <span className="field__label">可编辑业务资料（canEdit）</span>
      </label>
      <label className="field field--check">
        <input
          type="checkbox"
          name="isActive"
          value="on"
          defaultChecked={defaults?.isActive ?? true}
        />
        <span className="field__label">帐号启用</span>
      </label>
      <label className="field">
        <span className="field__label">
          {passwordMode === "create" ? "密码 *" : "重设密码（留空则不改）"}
        </span>
        <input
          name="password"
          type="password"
          required={passwordMode === "create"}
          minLength={passwordMode === "create" ? 8 : undefined}
          className="field__control"
          autoComplete="new-password"
          placeholder={
            passwordMode === "create"
              ? "至少 8 位"
              : "输入新密码以重设"
          }
        />
      </label>
    </>
  );
}
