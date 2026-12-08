import { describe, expect, it } from "vitest";
import {
  planCustomerCreatedLog,
  planCustomerFieldChangeLogs,
  planCustomerNoteLog,
} from "./updateLog";
import {
  buildCustomerFieldChanges,
  customerValuesFromForm,
} from "./customerFields";
import type { CustomerLead } from "@prisma/client";

function leadStub(
  partial: Partial<CustomerLead> &
    Pick<CustomerLead, "id" | "partyId" | "status" | "createdByUserId" | "title">,
): CustomerLead {
  return {
    recordCode: "D00001",
    packageTag: null,
    tradeLocations: [],
    brand: null,
    model: null,
    nicLabel: null,
    paymentMethods: [],
    needsOfflineCollect: false,
    companyName: null,
    contactName: null,
    contactPhone: null,
    contactEmail: null,
    quantityMin: null,
    quantityMax: null,
    targetPrice: null,
    currencies: ["CNY"],
    templateNote: null,
    specValues: {},
    tradeTermCodes: [],
    isIncomplete: false,
    missingFields: [],
    lastTimelineAt: null,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    ...partial,
  };
}

describe("customer update-log planners", () => {
  it("plans CREATED log with party + status + incompleteness", () => {
    const log = planCustomerCreatedLog({
      customerLeadId: "c1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      title: "采购 H100",
      statusLabel: "实客",
      partyName: "星河中介",
      isIncomplete: true,
    });
    expect(log.subjectType).toBe("CUSTOMER_LEAD");
    expect(log.eventType).toBe("CREATED");
    expect(log.title).toContain("采购 H100");
    expect(log.title).toContain("实客");
    expect(log.diff).toMatchObject({
      isIncomplete: true,
      partyName: "星河中介",
      createdBy: "业务用户 A",
    });
  });

  it("plans template-note change as TEMPLATE_NOTE_CHANGE", () => {
    const before = leadStub({
      id: "c1",
      partyId: "p1",
      status: "GENERAL",
      createdByUserId: "u1",
      title: "需求 A",
      templateNote: "旧备注",
    });
    const after = customerValuesFromForm({
      partyId: "p1",
      status: "GENERAL",
      title: "需求 A",
      templateNote: "新备注",
    });
    const changes = buildCustomerFieldChanges(before, after);
    const logs = planCustomerFieldChangeLogs({
      customerLeadId: "c1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 B",
      changes,
    });
    expect(logs).toHaveLength(1);
    expect(logs[0].eventType).toBe("TEMPLATE_NOTE_CHANGE");
    expect(logs[0].title).toBe("模版备注 : 旧备注 -> 新备注");
    expect(logs[0].body).toBeNull();
  });

  it("plans status change as STATUS_CHANGE", () => {
    const before = leadStub({
      id: "c1",
      partyId: "p1",
      status: "GENERAL",
      createdByUserId: "u1",
      title: "需求 A",
    });
    const after = customerValuesFromForm({
      partyId: "p1",
      status: "REAL",
      title: "需求 A",
    });
    const changes = buildCustomerFieldChanges(before, after);
    const logs = planCustomerFieldChangeLogs({
      customerLeadId: "c1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      changes,
    });
    expect(logs).toHaveLength(1);
    expect(logs[0].eventType).toBe("STATUS_CHANGE");
    expect(logs[0].title).toBe("状态 : 一般 -> 实客");
  });

  it("plans brand field change as 品牌 : NVIDIA -> Dell", () => {
    const before = leadStub({
      id: "c1",
      partyId: "p1",
      status: "GENERAL",
      createdByUserId: "u1",
      title: "需求 A",
      brand: "NVIDIA",
    });
    const after = customerValuesFromForm({
      partyId: "p1",
      status: "GENERAL",
      title: "需求 A",
      brand: "Dell",
    });
    const changes = buildCustomerFieldChanges(before, after);
    expect(changes).toHaveLength(1);
    expect(changes[0].title).toBe("品牌 : NVIDIA -> Dell");
  });

  it("plans NOTE log with body", () => {
    const log = planCustomerNoteLog({
      customerLeadId: "c1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      body: "跟进电话已打",
    });
    expect(log.eventType).toBe("NOTE");
    expect(log.body).toBe("跟进电话已打");
    expect(log.title).toContain("业务用户 A");
  });
});
