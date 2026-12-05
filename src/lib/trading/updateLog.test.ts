import { describe, expect, it } from "vitest";
import {
  assertSubjectIds,
  planPartyCreatedLog,
  planPartyFieldChangeLogs,
  planPartyNoteLog,
  type AppendUpdateLogInput,
} from "./updateLog";
import { buildPartyFieldChanges, partyValuesFromForm } from "./partyFields";
import type { Party } from "@prisma/client";

function partyStub(
  partial: Partial<Party> & Pick<Party, "id" | "name">,
): Party {
  return {
    recordCode: "C00001",
    role: null,
    contactName: null,
    contactPhone: null,
    contactEmail: null,
    address: null,
    remarks: null,
    isDisabled: false,
    createdByUserId: "u1",
    lastTimelineAt: null,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    ...partial,
  };
}

describe("party update-log planners", () => {
  it("requires partyId for PARTY subject", () => {
    const incomplete: AppendUpdateLogInput = {
      subjectType: "PARTY",
      eventType: "NOTE",
      actorUserId: "u1",
      actorDisplayName: "A",
      body: "hi",
    };
    expect(() => assertSubjectIds(incomplete)).toThrow(/partyId required/);
  });

  it("plans CREATED log with actor (no role)", () => {
    const log = planPartyCreatedLog({
      partyId: "p1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      name: "诚渊供应链",
    });
    expect(log).toMatchObject({
      subjectType: "PARTY",
      partyId: "p1",
      eventType: "CREATED",
      actorUserId: "u1",
      title: "建立联络人「诚渊供应链」",
    });
    expect(log.diff).toMatchObject({
      createdBy: "业务用户 A",
      name: "诚渊供应链",
    });
    expect(log.diff).not.toHaveProperty("roleLabel");
  });

  it("plans one FIELD_CHANGE log per changed card field including remarks and 停用", () => {
    const before = partyStub({
      id: "p1",
      name: "旧名",
      contactPhone: "+852-1111",
      remarks: "旧备注",
      isDisabled: false,
    });
    const after = partyValuesFromForm({
      name: "新名",
      contactPhone: "+852-2222",
      contactName: before.contactName,
      contactEmail: before.contactEmail,
      address: before.address,
      remarks: "新备注",
      isDisabled: "on",
    });
    const changes = buildPartyFieldChanges(before, after);
    expect(changes.map((c) => c.field).sort()).toEqual([
      "contactPhone",
      "isDisabled",
      "name",
      "remarks",
    ]);

    const logs = planPartyFieldChangeLogs({
      partyId: "p1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      changes,
    });

    expect(logs).toHaveLength(4);
    expect(logs.every((l) => l.eventType === "FIELD_CHANGE")).toBe(true);
    expect(logs.every((l) => l.partyId === "p1")).toBe(true);
    expect(logs.every((l) => l.actorUserId === "u1")).toBe(true);

    const nameLog = logs.find((l) => (l.diff as { field: string }).field === "name");
    expect(nameLog?.title).toBe("名称 : 旧名 -> 新名");
    const phoneLog = logs.find(
      (l) => (l.diff as { field: string }).field === "contactPhone",
    );
    expect(phoneLog?.title).toBe("电话 : +852-1111 -> +852-2222");
    const remarksLog = logs.find(
      (l) => (l.diff as { field: string }).field === "remarks",
    );
    expect(remarksLog?.title).toBe("备注 : 旧备注 -> 新备注");
    expect(remarksLog?.diff).toMatchObject({
      field: "remarks",
      from: "旧备注",
      to: "新备注",
      changedBy: "业务用户 A",
    });
    const disabledLog = logs.find(
      (l) => (l.diff as { field: string }).field === "isDisabled",
    );
    expect(disabledLog?.title).toBe("停用 : 否 -> 是");
  });

  it("plans NOTE log with free-text body and actor", () => {
    const log = planPartyNoteLog({
      partyId: "p1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      body: "已电话确认联络人",
    });
    expect(log).toMatchObject({
      subjectType: "PARTY",
      partyId: "p1",
      eventType: "NOTE",
      body: "已电话确认联络人",
      title: "日志 · 业务用户 A",
      actorUserId: "u1",
    });
  });

  it("skips FIELD_CHANGE when nothing changed", () => {
    const before = partyStub({
      id: "p1",
      name: "同名",
      contactName: "王",
      remarks: "备",
    });
    const after = partyValuesFromForm({
      name: "同名",
      contactName: "王",
      remarks: "备",
    });
    expect(buildPartyFieldChanges(before, after)).toEqual([]);
    expect(
      planPartyFieldChangeLogs({
        partyId: "p1",
        actorUserId: "u1",
        actorDisplayName: "A",
        changes: [],
      }),
    ).toEqual([]);
  });
});
