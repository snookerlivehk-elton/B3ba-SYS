import type { PartyRole } from "@prisma/client";
import { PARTY_ROLE_LABELS } from "@/lib/trading/statusLabels";

export type PartyFormDefaults = {
  role?: PartyRole;
  name?: string;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  address?: string | null;
};

export function PartyFormFields({
  defaults,
  readOnly = false,
}: {
  defaults?: PartyFormDefaults;
  readOnly?: boolean;
}) {
  return (
    <>
      <label className="field">
        <span className="field__label">角色 *</span>
        <select
          name="role"
          required
          disabled={readOnly}
          defaultValue={defaults?.role ?? "SUPPLIER"}
          className="field__control"
        >
          {(Object.keys(PARTY_ROLE_LABELS) as PartyRole[]).map((role) => (
            <option key={role} value={role}>
              {PARTY_ROLE_LABELS[role]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">名称 *</span>
        <input
          name="name"
          required
          readOnly={readOnly}
          defaultValue={defaults?.name ?? ""}
          placeholder="公司／联络人名称"
          className="field__control"
          autoComplete="organization"
        />
      </label>
      <label className="field">
        <span className="field__label">联络人</span>
        <input
          name="contactName"
          readOnly={readOnly}
          defaultValue={defaults?.contactName ?? ""}
          className="field__control"
          autoComplete="name"
        />
      </label>
      <label className="field">
        <span className="field__label">电话</span>
        <input
          name="contactPhone"
          type="tel"
          readOnly={readOnly}
          defaultValue={defaults?.contactPhone ?? ""}
          className="field__control"
          autoComplete="tel"
        />
      </label>
      <label className="field">
        <span className="field__label">电邮</span>
        <input
          name="contactEmail"
          type="email"
          readOnly={readOnly}
          defaultValue={defaults?.contactEmail ?? ""}
          className="field__control"
          autoComplete="email"
        />
      </label>
      <label className="field">
        <span className="field__label">地址</span>
        <textarea
          name="address"
          readOnly={readOnly}
          defaultValue={defaults?.address ?? ""}
          rows={3}
          className="field__control"
        />
      </label>
    </>
  );
}
