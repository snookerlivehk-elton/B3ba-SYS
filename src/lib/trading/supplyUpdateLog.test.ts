import { describe, expect, it } from "vitest";
import {
  planSupplyCreatedLog,
  planSupplyFieldChangeLogs,
  planSupplyNoteLog,
  planSupplyPackageChangeLogs,
} from "./updateLog";
import {
  buildSupplyFieldChanges,
  buildSupplyPackageChanges,
  supplyValuesFromForm,
} from "./supplyFields";
import type { SupplyOffer } from "@prisma/client";

function offerStub(
  partial: Partial<SupplyOffer> &
    Pick<SupplyOffer, "id" | "partyId" | "status" | "createdByUserId">,
): SupplyOffer {
  return {
    recordCode: "S00001",
    title: null,
    packageTag: null,
    tradeLocations: [],
    listingCode: null,
    channelName: null,
    goodsForm: null,
    brand: null,
    model: null,
    chassisModel: null,
    memoryLabel: null,
    nicLabel: null,
    gpuCount: null,
    gpuModule: null,
    cpuSpec: null,
    storageSpec: null,
    goodsCondition: null,
    burnInStatus: null,
    qtyTotal: null,
    qtySold: null,
    quantityAvailable: null,
    moq: null,
    paymentMethods: [],
    currencies: ["CNY"],
    costMin: null,
    costMax: null,
    quoteMin: null,
    quoteMax: null,
    offlineCollect: false,
    originRegion: null,
    originCity: null,
    deliveryRegion: null,
    deliveryCity: null,
    deliveryStatus: null,
    spotOrForward: null,
    sellerEntityTier: null,
    buyerEntityReq: null,
    verificationModes: [],
    buyerVerifyReqs: null,
    pickupFlow: null,
    tradeProcessNotes: null,
    trackRecordNote: null,
    urgencyNote: null,
    offerValidUntil: null,
    intermediaryFeePayer: null,
    intermediaryFeePctMin: null,
    intermediaryFeePctMax: null,
    supplierName: null,
    contactName: null,
    contactPhone: null,
    contactEmail: null,
    templateNote: null,
    specValues: null,
    tradeTermCodes: [],
    isIncomplete: false,
    missingFields: [],
    lastTimelineAt: null,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    ...partial,
  };
}

describe("supply update-log planners", () => {
  it("plans CREATED log with party + status + incompleteness", () => {
    const log = planSupplyCreatedLog({
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      title: "H100 热门",
      statusLabel: "热门",
      partyName: "诚渊供应链",
      isIncomplete: true,
    });
    expect(log).toMatchObject({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      eventType: "CREATED",
      title: "建立货源「H100 热门」（热门 · 诚渊供应链）",
    });
    expect(log.diff).toMatchObject({
      isIncomplete: true,
      createdBy: "业务用户 A",
    });
  });

  it("plans STATUS_CHANGE and TEMPLATE_NOTE_CHANGE separately", () => {
    const before = offerStub({
      id: "s1",
      partyId: "p1",
      status: "CURRENT",
      createdByUserId: "u1",
      templateNote: "旧备注",
      packageTag: "SPOT",
      brand: "NVIDIA",
      quantityAvailable: 2,
      tradeLocations: ["国内"],
    });
    const after = supplyValuesFromForm({
      partyId: "p1",
      status: "HOT",
      templateNote: "新备注",
      packageTag: "SPOT",
      brand: "NVIDIA",
      quantityAvailable: 2,
      tradeLocations: ["国内"],
    });
    const changes = buildSupplyFieldChanges(before, after);
    expect(changes.map((c) => c.field).sort()).toEqual(["status", "templateNote"]);

    const logs = planSupplyFieldChangeLogs({
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      changes,
    });

    const statusLog = logs.find((l) => l.eventType === "STATUS_CHANGE");
    const noteLog = logs.find((l) => l.eventType === "TEMPLATE_NOTE_CHANGE");
    expect(statusLog?.title).toBe("状态 : 在售 -> 热门");
    expect(noteLog?.title).toBe("模版备注 : 旧备注 -> 新备注");
    expect(noteLog?.body).toBeNull();
    expect(noteLog?.diff).toMatchObject({
      field: "templateNote",
      from: "旧备注",
      to: "新备注",
      changedBy: "业务用户 A",
    });
  });

  it("plans quantity field change as 可售数量 : 8 -> 256", () => {
    const before = offerStub({
      id: "s1",
      partyId: "p1",
      status: "CURRENT",
      createdByUserId: "u1",
      quantityAvailable: 8,
    });
    const after = supplyValuesFromForm({
      partyId: "p1",
      status: "CURRENT",
      quantityAvailable: 256,
    });
    const changes = buildSupplyFieldChanges(before, after);
    expect(changes).toHaveLength(1);
    expect(changes[0].title).toBe("可售数量 : 8 -> 256");

    const logs = planSupplyFieldChangeLogs({
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      changes,
    });
    expect(logs[0].eventType).toBe("FIELD_CHANGE");
    expect(logs[0].title).toBe("可售数量 : 8 -> 256");
  });

  it("plans per-field package diffs instead of 套餐资料已更新", () => {
    const changes = buildSupplyPackageChanges(
      { moq: 1, unitPriceAmount: 100, currency: "CNY", label: "现货" },
      { moq: 8, unitPriceAmount: 100, currency: "USD", label: "现货" },
    );
    expect(changes.map((c) => c.title).sort()).toEqual([
      "套餐MOQ : 1 -> 8",
      "套餐币种 : CNY -> USD",
    ]);

    const logs = planSupplyPackageChangeLogs({
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      changes,
    });
    expect(logs.every((l) => l.eventType === "FIELD_CHANGE")).toBe(true);
    expect(logs.every((l) => l.body === null)).toBe(true);
    expect(logs.map((l) => l.title)).toEqual(changes.map((c) => c.title));
  });

  it("plans package clear as before → （空）", () => {
    const changes = buildSupplyPackageChanges(
      { moq: 2, unitPriceAmount: 50, currency: "CNY", label: null },
      null,
    );
    expect(changes.find((c) => c.field === "package.moq")?.title).toBe(
      "套餐MOQ : 2 -> （空）",
    );
  });

  it("truncates long template-note titles but keeps full diff", () => {
    const long = `${"旧".repeat(120)}\n第二行`;
    const before = offerStub({
      id: "s1",
      partyId: "p1",
      status: "CURRENT",
      createdByUserId: "u1",
      templateNote: long,
    });
    const after = supplyValuesFromForm({
      partyId: "p1",
      status: "CURRENT",
      templateNote: "新备注",
    });
    const changes = buildSupplyFieldChanges(before, after);
    const logs = planSupplyFieldChangeLogs({
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      changes,
    });
    expect(logs[0].eventType).toBe("TEMPLATE_NOTE_CHANGE");
    expect(logs[0].title).toMatch(/^模版备注 : 旧+… -> 新备注$/);
    expect(logs[0].title?.includes("\n")).toBe(false);
    expect(logs[0].body).toBeNull();
    expect(logs[0].diff).toMatchObject({ from: long, to: "新备注" });
  });

  it("plans NOTE log with free-text body", () => {
    const log = planSupplyNoteLog({
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      body: "客户已询价",
    });
    expect(log).toMatchObject({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      eventType: "NOTE",
      body: "客户已询价",
      title: "日志 · 业务用户 A",
    });
  });

  it("plans NOTE log with title tag and reminderDueAt", () => {
    const due = new Date("2026-12-08T04:00:00.000Z");
    const log = planSupplyNoteLog({
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      body: "下周跟进",
      titleTag: "跟进",
      reminderDueAt: due,
    });
    expect(log.title).toBe("跟进 · 业务用户 A");
    expect(log.titleTag).toBe("跟进");
    expect(log.reminderDueAt).toEqual(due);
    expect(log.diff).toMatchObject({
      titleTag: "跟进",
      reminderDueAt: due.toISOString(),
    });
  });
});
