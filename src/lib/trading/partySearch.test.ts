import { describe, expect, it } from "vitest";

/** Mirrors PartyKeywordSelect fuzzy filter (编号／名称／联络人／电话／电邮). */
function filterParties(
  parties: Array<{
    id: string;
    name: string;
    recordCode?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    contactEmail?: string | null;
  }>,
  keyword: string,
) {
  const q = keyword.trim().toLowerCase();
  if (!q) return parties;
  const tokens = q.split(/\s+/).filter(Boolean);
  return parties.filter((p) => {
    const hay = [
      p.recordCode,
      p.name,
      p.contactName,
      p.contactPhone,
      p.contactEmail,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => hay.includes(token));
  });
}

const sample = [
  {
    id: "1",
    recordCode: "C00001",
    name: "诚渊供应链",
    contactName: "王经理",
    contactPhone: "+852-90001111",
    contactEmail: "wang@chengyuan.example",
  },
  {
    id: "2",
    recordCode: "C00002",
    name: "星河贸易",
    contactName: "李经理",
    contactPhone: "+86-13900000000",
    contactEmail: "li@xinghe.example",
  },
];

describe("party fuzzy search (no role filter)", () => {
  it("matches name", () => {
    expect(filterParties(sample, "诚渊").map((p) => p.id)).toEqual(["1"]);
  });

  it("matches record code", () => {
    expect(filterParties(sample, "C00002").map((p) => p.id)).toEqual(["2"]);
    expect(filterParties(sample, "c0000").map((p) => p.id)).toEqual([
      "1",
      "2",
    ]);
  });

  it("matches contact person", () => {
    expect(filterParties(sample, "李经理").map((p) => p.id)).toEqual(["2"]);
  });

  it("matches phone", () => {
    expect(filterParties(sample, "90001111").map((p) => p.id)).toEqual(["1"]);
  });

  it("matches email", () => {
    expect(filterParties(sample, "xinghe.example").map((p) => p.id)).toEqual([
      "2",
    ]);
  });

  it("AND-matches multi-token keyword", () => {
    expect(filterParties(sample, "星河 李").map((p) => p.id)).toEqual(["2"]);
    expect(filterParties(sample, "诚渊 李")).toEqual([]);
  });

  it("returns all when keyword empty", () => {
    expect(filterParties(sample, "  ")).toHaveLength(2);
  });
});
