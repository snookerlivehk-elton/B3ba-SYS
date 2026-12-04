import type { CSSProperties } from "react";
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

const fieldStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 4,
  marginBottom: "0.75rem",
};

const inputStyle: CSSProperties = {
  padding: "0.45rem 0.55rem",
  border: "1px solid #c5ccd8",
  borderRadius: 4,
  fontSize: "0.95rem",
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
      <label style={fieldStyle}>
        <span>角色 *</span>
        <select
          name="role"
          required
          disabled={readOnly}
          defaultValue={defaults?.role ?? "SUPPLIER"}
          style={inputStyle}
        >
          {(Object.keys(PARTY_ROLE_LABELS) as PartyRole[]).map((role) => (
            <option key={role} value={role}>
              {PARTY_ROLE_LABELS[role]}
            </option>
          ))}
        </select>
      </label>
      <label style={fieldStyle}>
        <span>名称 *</span>
        <input
          name="name"
          required
          readOnly={readOnly}
          defaultValue={defaults?.name ?? ""}
          placeholder="公司／联络人名称"
          style={inputStyle}
        />
      </label>
      <label style={fieldStyle}>
        <span>联络人</span>
        <input
          name="contactName"
          readOnly={readOnly}
          defaultValue={defaults?.contactName ?? ""}
          style={inputStyle}
        />
      </label>
      <label style={fieldStyle}>
        <span>电话</span>
        <input
          name="contactPhone"
          readOnly={readOnly}
          defaultValue={defaults?.contactPhone ?? ""}
          style={inputStyle}
        />
      </label>
      <label style={fieldStyle}>
        <span>电邮</span>
        <input
          name="contactEmail"
          type="email"
          readOnly={readOnly}
          defaultValue={defaults?.contactEmail ?? ""}
          style={inputStyle}
        />
      </label>
      <label style={fieldStyle}>
        <span>地址</span>
        <textarea
          name="address"
          readOnly={readOnly}
          defaultValue={defaults?.address ?? ""}
          rows={2}
          style={{ ...inputStyle, resize: "vertical" }}
        />
      </label>
    </>
  );
}
