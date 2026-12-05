"use client";

/** Mobile-first multi-select via large touch checkboxes + optional custom text. */
export function MultiCheckField({
  name,
  label,
  options,
  defaults = [],
  customName,
  customPlaceholder,
  requiredHint,
  readOnly = false,
}: {
  name: string;
  label: string;
  options: string[];
  defaults?: string[];
  customName?: string;
  customPlaceholder?: string;
  requiredHint?: string;
  readOnly?: boolean;
}) {
  const selected = new Set(defaults.map((d) => d.trim()).filter(Boolean));
  const customDefault = defaults
    .filter((d) => d.trim() && !options.includes(d.trim()))
    .join("、");

  return (
    <fieldset className="supply-fieldset">
      <legend className="supply-fieldset__legend">
        {label}
        {requiredHint ? ` ${requiredHint}` : ""}
      </legend>
      <div className="chip-check-grid">
        {options.map((opt) => (
          <label key={opt} className="chip-check">
            <input
              type="checkbox"
              name={name}
              value={opt}
              defaultChecked={selected.has(opt)}
              disabled={readOnly}
            />
            <span>{opt}</span>
          </label>
        ))}
      </div>
      {customName ? (
        <label className="field" style={{ marginTop: "0.5rem" }}>
          <span className="field__label">其他（可多值，顿号分隔）</span>
          <input
            name={customName}
            readOnly={readOnly}
            defaultValue={customDefault}
            placeholder={customPlaceholder ?? "自定义…"}
            className="field__control"
          />
        </label>
      ) : null}
    </fieldset>
  );
}
