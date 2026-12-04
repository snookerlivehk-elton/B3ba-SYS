"use client";

import { useMemo, useState } from "react";
import type { PartyRole } from "@prisma/client";
import { PARTY_ROLE_LABELS } from "@/lib/trading/statusLabels";

export type PartyOption = {
  id: string;
  name: string;
  role: PartyRole;
  contactName?: string | null;
};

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
    return parties.filter((p) => {
      const hay = [p.name, p.contactName, PARTY_ROLE_LABELS[p.role]]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [parties, keyword]);

  const selected = parties.find((p) => p.id === selectedId);

  if (readOnly) {
    return (
      <label className="field">
        <span className="field__label">Party（供货商／中介人） *</span>
        <input type="hidden" name={name} value={selectedId} />
        <input
          readOnly
          className="field__control"
          value={
            selected
              ? `${selected.name}（${PARTY_ROLE_LABELS[selected.role]}）`
              : "（未选择）"
          }
        />
      </label>
    );
  }

  return (
    <div className="field">
      <span className="field__label">Party（供货商／中介人） *</span>
      <input
        type="search"
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder="关键字筛选名称／联络人／角色"
        className="field__control"
        autoComplete="off"
        aria-label="Party 关键字筛选"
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
            {p.name}（{PARTY_ROLE_LABELS[p.role]}）
            {p.contactName ? ` · ${p.contactName}` : ""}
          </option>
        ))}
      </select>
      {filtered.length === 0 ? (
        <p className="muted" style={{ marginTop: "0.35rem" }}>
          无匹配联络人。请先到「供货商·中介人」建立。
        </p>
      ) : null}
    </div>
  );
}
