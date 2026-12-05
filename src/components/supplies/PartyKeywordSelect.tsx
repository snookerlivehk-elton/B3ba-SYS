"use client";

import { useMemo, useState } from "react";

export type PartyOption = {
  id: string;
  name: string;
  recordCode?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
};

function partySearchHaystack(p: PartyOption): string {
  return [p.recordCode, p.name, p.contactName, p.contactPhone, p.contactEmail]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function partyOptionLabel(p: PartyOption): string {
  const bits = [p.recordCode, p.name].filter(Boolean) as string[];
  if (p.contactName) bits.push(p.contactName);
  if (p.contactPhone) bits.push(p.contactPhone);
  return bits.join(" · ");
}

export function PartyKeywordSelect({
  parties,
  name = "partyId",
  defaultPartyId,
  readOnly = false,
  required = true,
}: {
  parties: PartyOption[];
  name?: string;
  defaultPartyId?: string;
  readOnly?: boolean;
  required?: boolean;
}) {
  const [keyword, setKeyword] = useState("");
  const [selectedId, setSelectedId] = useState(defaultPartyId ?? "");

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return parties;
    const tokens = q.split(/\s+/).filter(Boolean);
    return parties.filter((p) => {
      const hay = partySearchHaystack(p);
      return tokens.every((token) => hay.includes(token));
    });
  }, [parties, keyword]);

  const selected = parties.find((p) => p.id === selectedId);

  if (readOnly) {
    return (
      <label className="field">
        <span className="field__label">联络人 *</span>
        <input type="hidden" name={name} value={selectedId} />
        <input
          readOnly
          className="field__control"
          value={selected ? partyOptionLabel(selected) : "（未选择）"}
        />
      </label>
    );
  }

  return (
    <div className="field">
      <span className="field__label">联络人 *</span>
      <input
        type="search"
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder="模糊搜编号／名称／联络人／电话／电邮"
        className="field__control"
        autoComplete="off"
        enterKeyHint="search"
        aria-label="联络人关键字筛选"
      />
      <select
        name={name}
        required={required}
        value={selectedId}
        onChange={(e) => setSelectedId(e.target.value)}
        className="field__control"
        style={{ marginTop: "0.45rem" }}
      >
        <option value="">请选择…</option>
        {filtered.map((p) => (
          <option key={p.id} value={p.id}>
            {partyOptionLabel(p)}
            {p.contactEmail ? ` · ${p.contactEmail}` : ""}
          </option>
        ))}
      </select>
      {filtered.length === 0 ? (
        <p className="muted" style={{ marginTop: "0.35rem" }}>
          无匹配联络人。请先到「联络人」建立。
        </p>
      ) : null}
    </div>
  );
}
