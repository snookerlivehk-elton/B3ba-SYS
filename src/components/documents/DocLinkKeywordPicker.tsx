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

/** Optional single-select typeahead for linking one supply or customer to a draft. */
export function DocLinkKeywordPicker({
  name,
  label,
  search,
  placeholder = "关键字搜索…",
  emptyHint = "可选。选定后字段会注入初稿提示。",
  idleHint = "输入关键字，或从最近结果中选择",
}: {
  name: string;
  label: string;
  search: SearchFn;
  placeholder?: string;
  emptyHint?: string;
  idleHint?: string;
}) {
  const listId = useId();
  const [keyword, setKeyword] = useState("");
  const [selected, setSelected] = useState<DealSearchOption | null>(null);
  const { results, pending, searched } = useDebouncedSearch(search, keyword);

  const visible = results.filter((r) => r.id !== selected?.id);

  function pick(row: DealSearchOption) {
    setSelected(row);
    setKeyword("");
  }

  function clear() {
    setSelected(null);
  }

  return (
    <fieldset className="note-tag-fieldset deal-keyword-picker doc-link-picker">
      <legend className="field__label">{label}</legend>
      {selected ? (
        <input type="hidden" name={name} value={selected.id} />
      ) : null}

      {selected ? (
        <ul className="deal-keyword-chips">
          <li className="deal-keyword-chip">
            <span className="deal-keyword-chip__label">
              {selected.label}
              {selected.meta ? ` · ${selected.meta}` : ""}
            </span>
            <button
              type="button"
              className="deal-keyword-chip__remove"
              aria-label={`清除 ${selected.label}`}
              onClick={clear}
            >
              ×
            </button>
          </li>
        </ul>
      ) : (
        <p className="muted" style={{ margin: "0 0 0.55rem" }}>
          {emptyHint}
        </p>
      )}

      {!selected ? (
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
            {!pending && searched && visible.length === 0
              ? keyword.trim()
                ? "无匹配结果"
                : idleHint
              : null}
          </div>
          <ul id={listId} className="deal-keyword-results" role="listbox">
            {visible.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="deal-keyword-result"
                  onClick={() => pick(row)}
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
      ) : null}
    </fieldset>
  );
}
