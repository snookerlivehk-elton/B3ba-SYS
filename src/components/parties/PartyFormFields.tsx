export type PartyFormDefaults = {
  name?: string;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  address?: string | null;
  remarks?: string | null;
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
          inputMode="tel"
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
          inputMode="email"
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
      <label className="field">
        <span className="field__label">备注</span>
        <textarea
          name="remarks"
          readOnly={readOnly}
          defaultValue={defaults?.remarks ?? ""}
          rows={3}
          className="field__control"
          placeholder="联络备注（变更写入更新日志）"
        />
      </label>
    </>
  );
}
