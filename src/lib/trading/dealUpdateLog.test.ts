import { describe, expect, it } from "vitest";
import {
  formatDealHeader,
  parseDealStatus,
  supplyDisplayLabel,
  customerDisplayLabel,
} from "./dealLabels";
import {
  DEAL_RELATED_ENTITY_TYPE,
  formatSyncedDealNoteTitle,
  planDealCreatedLog,
  planDealNoteLog,
  planDealStatusChangeLog,
  planSyncedLinkedNotes,
} from "./dealUpdateLog";

describe("dealLabels", () => {
  it("formats header 货 × 客", () => {
    expect(
      formatDealHeader({
        supplyLabel: "H100 货源",
        customerLabels: ["甲公司", "乙公司"],
      }),
    ).toBe("货 H100 货源 × 客 甲公司／乙公司");
  });

  it("parses DealStatus", () => {
    expect(parseDealStatus("CONTINUE")).toBe("CONTINUE");
    expect(parseDealStatus("TERMINATED")).toBe("TERMINATED");
    expect(parseDealStatus("OTHER")).toBeNull();
  });

  it("builds supply／customer display labels", () => {
    expect(supplyDisplayLabel({ title: " T ", brand: "B", model: "M" })).toBe(
      "T",
    );
    expect(supplyDisplayLabel({ title: null, brand: "B", model: "M" })).toBe(
      "B M",
    );
    expect(customerDisplayLabel({ title: "", companyName: "Co" })).toBe("Co");
  });
});

describe("dealUpdateLog planners", () => {
  it("plans CREATED log", () => {
    const log = planDealCreatedLog({
      dealId: "d1",
      actorUserId: "u1",
      actorDisplayName: "A",
      supplyLabel: "货A",
      customerLabels: ["客B", "客C"],
    });
    expect(log).toMatchObject({
      dealId: "d1",
      eventType: "CREATED",
      title: "建立洽谈 · 货 货A × 客 客B／客C",
    });
  });

  it("plans NOTE with sync flag and tags", () => {
    const log = planDealNoteLog({
      dealId: "d1",
      actorUserId: "u1",
      actorDisplayName: "业务",
      body: "买方看样中",
      titleTag: "买方预备中",
      syncToLinked: true,
    });
    expect(log).toMatchObject({
      eventType: "NOTE",
      title: "买方预备中 · 业务",
      body: "买方看样中",
      titleTag: "买方预备中",
      syncedToLinked: true,
    });
  });

  it("plans STATUS_CHANGE", () => {
    const log = planDealStatusChangeLog({
      dealId: "d1",
      actorUserId: "u1",
      actorDisplayName: "A",
      from: "CONTINUE",
      to: "TERMINATED",
    });
    expect(log.eventType).toBe("STATUS_CHANGE");
    expect(log.title).toContain("继续 → 终止");
    expect(log.diff).toMatchObject({ from: "CONTINUE", to: "TERMINATED" });
  });

  it("plans synced linked notes for supply + each customer", () => {
    const rows = planSyncedLinkedNotes({
      dealId: "d1",
      supplyOfferId: "s1",
      customerLeadIds: ["c1", "c2"],
      actorUserId: "u1",
      actorDisplayName: "A",
      body: "同步内容",
      titleTag: "货方预备中",
    });
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      relatedEntityType: DEAL_RELATED_ENTITY_TYPE,
      relatedEntityId: "d1",
      title: "洽谈 · 货方预备中 · A",
      body: "同步内容",
    });
    expect(rows[1].customerLeadId).toBe("c1");
    expect(rows[2].customerLeadId).toBe("c2");
    expect(formatSyncedDealNoteTitle({ actorDisplayName: "A" })).toBe(
      "洽谈 · A",
    );
  });
});
