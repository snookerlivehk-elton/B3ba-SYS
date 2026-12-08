"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { UNSPECIFIED_FIELD_VALUE } from "@/lib/trading/unspecifiedField";

/**
 * Free-text + visible history suggestions.
 * Cause of empty dropdown: native &lt;datalist&gt; is unreliable on
 * mobile WebKit／Chrome (~390px) — focus／tap often shows no list.
 * This combobox opens on focus／click, keeps free-text, and stays
 * uncontrolled so AI intake setInputValue still works.
 */
export function HistorySuggestField({
  name,
  label,
  options,
  defaultValue,
  listId: _listId,
  placeholder,
  readOnly = false,
  hint,
}: {
  name: string;
  label: string;
  options: string[];
  defaultValue?: string | null;
  /** Kept for call-site compat; suggestions render in-component. */
  listId?: string;
  placeholder?: string;
  readOnly?: boolean;
  hint?: string;
}) {
  const reactId = useId();
  const panelId = `history-suggest-${reactId.replace(/:/g, "")}`;
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const initial = (defaultValue ?? "").trim() || UNSPECIFIED_FIELD_VALUE;
  const [filter, setFilter] = useState(initial);
  const [open, setOpen] = useState(false);

  const mergedOptions = useMemo(() => {
    const set = new Set<string>();
    set.add(UNSPECIFIED_FIELD_VALUE);
    for (const opt of options) {
      const t = opt.trim();
      if (t) set.add(t);
    }
    return [...set];
  }, [options]);

  /** Always include 無指定; empty lexicon still shows it; no-match filter falls back to full list. */
  const shownOptions = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const unspecified = UNSPECIFIED_FIELD_VALUE.toLowerCase();
    if (!q || q === unspecified) return mergedOptions;
    const hits = mergedOptions.filter((opt) =>
      opt.toLowerCase().includes(q),
    );
    if (hits.length === 0) return mergedOptions;
    return hits.some((h) => h === UNSPECIFIED_FIELD_VALUE)
      ? hits
      : [UNSPECIFIED_FIELD_VALUE, ...hits];
  }, [mergedOptions, filter]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent | TouchEvent) {
      const el = wrapRef.current;
      if (!el) return;
      if (event.target instanceof Node && !el.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [open]);

  if (readOnly) {
    return (
      <label className="field">
        <span className="field__label">{label}</span>
        <input
          name={name}
          readOnly
          defaultValue={initial}
          className="field__control"
        />
        {hint ? (
          <span className="muted" style={{ fontSize: "0.78rem" }}>
            {hint}
          </span>
        ) : null}
      </label>
    );
  }

  return (
    <div className="field history-suggest" ref={wrapRef}>
      <label className="field__label" htmlFor={panelId + "-input"}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={panelId + "-input"}
        name={name}
        defaultValue={initial}
        onChange={(e) => {
          setFilter(e.target.value);
          setOpen(true);
        }}
        onInput={(e) => {
          // AI intake / programmatic fills dispatch input events
          setFilter((e.target as HTMLInputElement).value);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        placeholder={placeholder ?? "选历史或自填；默认無指定"}
        className="field__control"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={panelId}
        aria-autocomplete="list"
      />
      {open ? (
        <ul
          id={panelId}
          className="history-suggest__list"
          role="listbox"
          aria-label={`${label}历史建议`}
        >
          {shownOptions.map((opt) => (
            <li key={opt} role="option">
              <button
                type="button"
                className="history-suggest__option"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (inputRef.current) {
                    inputRef.current.value = opt;
                    inputRef.current.dispatchEvent(
                      new Event("input", { bubbles: true }),
                    );
                  }
                  setFilter(opt);
                  setOpen(false);
                }}
              >
                {opt}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {hint ? (
        <span className="muted" style={{ fontSize: "0.78rem" }}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}
