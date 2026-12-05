"use client";

/** Free-text + datalist from historical values（dropdown + ANY）. */
export function HistorySuggestField({
  name,
  label,
  options,
  defaultValue,
  listId,
  placeholder,
  readOnly = false,
  hint,
}: {
  name: string;
  label: string;
  options: string[];
  defaultValue?: string | null;
  listId: string;
  placeholder?: string;
  readOnly?: boolean;
  hint?: string;
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input
        name={name}
        list={listId}
        readOnly={readOnly}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder ?? "选历史或自填 ANY"}
        className="field__control"
        autoComplete="off"
      />
      <datalist id={listId}>
        {options.map((opt) => (
          <option key={opt} value={opt} />
        ))}
      </datalist>
      {hint ? (
        <span className="muted" style={{ fontSize: "0.78rem" }}>
          {hint}
        </span>
      ) : null}
    </label>
  );
}
