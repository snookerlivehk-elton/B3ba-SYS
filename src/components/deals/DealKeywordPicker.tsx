"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { DealSearchOption } from "@/lib/trading/dealSearch";

const DEBOUNCE_MS = 280;

type SearchFn = (query: string) => Promise<DealSearchOption[]>;

function useDebouncedSearch(search: SearchFn, query: string) {
  const [results, setResults] = useState<DealSearchOption[]>([]);
  const [pending, startTransition] = useTransition();
  const [searched, setSearched] = useState(false);
  const reqSeq = useRef(0);

  useEffect(() => {
    const seq = ++reqSeq.current;
    const timer = window.setTimeout(() => {
      startTransition(async () => {
        try {
          const rows = await search(query);
          if (seq === reqSeq.current) {
            setResults(rows);
            setSearched(true);
          }
        } catch {
          if (seq === reqSeq.current) {
            setResults([]);
            setSearched(true);
          }
        }
      });
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query, search]);

  return { results, pending, searched };
}

/** Single-select typeahead (supply pick). */
export function DealKeywordSinglePicker({
  name,
  label,
  search,
  placeholder = "关键字搜索…",
  required = true,
  initialSelected,
}: {
  name: string;
  label: string;
  search: SearchFn;
  placeholder?: string;
  required?: boolean;
  initialSelected?: DealSearchOption | null;
}) {
  const listId = useId();
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<DealSearchOption | null>(
    initialSelected ?? null,
  );
  const { results, pending, searched } = useDebouncedSearch(search, keyword);

  return (
    <div className="field deal-keyword-picker">
      <span className="field__label">{label}</span>
      <input type="hidden" name={name} value={selected?.id ?? ""} required={required} />
      {selected ? (
        <div className="deal-keyword-selected">
          <div className="deal-keyword-selected__body">
            <strong>{selected.label}</strong>
            {selected.meta ? (
              <span className="muted deal-keyword-selected__meta">
                {selected.meta}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            className="btn-secondary deal-keyword-clear"
            onClick={() => {
              setSelected(null);
              setKeyword("");
            }}
          >
            更换
          </button>
        </div>
      ) : (
        <>
          <input
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={placeholder}
            className="field__control"
            autoComplete="off"
            aria-label={label}
            aria-controls={listId}
          />
          <div className="deal-keyword-status muted" aria-live="polite">
            {pending ? "搜索中…" : null}
            {!pending && searched && results.length === 0
              ? "无匹配结果"
              : null}
          </div>
          <ul id={listId} className="deal-keyword-results" role="listbox">
            {results.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="deal-keyword-result"
                  onClick={() => {
                    setSelected(row);
                    setKeyword("");
                  }}
                >
                  <span className="deal-keyword-result__label">{row.label}</span>
                  {row.meta ? (
                    <span className="deal-keyword-result__meta muted">
                      {row.meta}
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Multi-select typeahead (customer pick → one Deal line each). */
export function DealKeywordMultiPicker({
  name,
  label,
  search,
  locked,
  placeholder = "关键字搜索客源…",
}: {
  name: string;
  label: string;
  search: SearchFn;
  locked?: DealSearchOption[];
  placeholder?: string;
}) {
  const listId = useId();
  const lockedIds = new Set((locked ?? []).map((r) => r.id));
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<DealSearchOption[]>(locked ?? []);
  const { results, pending, searched } = useDebouncedSearch(search, keyword);

  const selectedIds = new Set(selected.map((r) => r.id));
  const visible = results.filter((r) => !selectedIds.has(r.id));

  function add(row: DealSearchOption) {
    setSelected((prev) =>
      prev.some((p) => p.id === row.id) ? prev : [...prev, row],
    );
    setKeyword("");
  }

  function remove(id: string) {
    if (lockedIds.has(id)) return;
    setSelected((prev) => prev.filter((p) => p.id !== id));
  }

  return (
    <fieldset className="note-tag-fieldset deal-customer-fieldset deal-keyword-picker">
      <legend className="field__label">{label}</legend>
      {selected.map((row) => (
        <input key={row.id} type="hidden" name={name} value={row.id} />
      ))}

      {selected.length > 0 ? (
        <ul className="deal-keyword-chips">
          {selected.map((row) => {
            const isLocked = lockedIds.has(row.id);
            return (
              <li key={row.id} className="deal-keyword-chip">
                <span className="deal-keyword-chip__label">
                  {row.label}
                  {isLocked ? "（已选）" : ""}
                </span>
                {!isLocked ? (
                  <button
                    type="button"
                    className="deal-keyword-chip__remove"
                    aria-label={`移除 ${row.label}`}
                    onClick={() => remove(row.id)}
                  >
                    ×
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted" style={{ margin: "0 0 0.55rem" }}>
          尚未选择客源。每位客源将建立一条独立洽谈。
        </p>
      )}

      <input
        type="search"
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder={placeholder}
        className="field__control"
        autoComplete="off"
        aria-label={label}
        aria-controls={listId}
      />
      <div className="deal-keyword-status muted" aria-live="polite">
        {pending ? "搜索中…" : null}
        {!pending && searched && visible.length === 0
          ? keyword.trim()
            ? "无匹配结果"
            : "输入关键字，或从最近客源中选择"
          : null}
      </div>
      <ul id={listId} className="deal-keyword-results" role="listbox">
        {visible.map((row) => (
          <li key={row.id}>
            <button
              type="button"
              className="deal-keyword-result"
              onClick={() => add(row)}
            >
              <span className="deal-keyword-result__label">{row.label}</span>
              {row.meta ? (
                <span className="deal-keyword-result__meta muted">
                  {row.meta}
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
