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
  partial: Partial<Party> & Pick<Party, "id" | "name" | "role">,
): Party {
  return {
    contactName: null,
    contactPhone: null,
    contactEmail: null,
    address: null,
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

  it("plans CREATED log with actor + role", () => {
    const log = planPartyCreatedLog({
      partyId: "p1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      name: "诚渊供应链",
      roleLabel: "供货商",
    });
    expect(log).toMatchObject({
      subjectType: "PARTY",
      partyId: "p1",
      eventType: "CREATED",
      actorUserId: "u1",
      title: "建立联络人「诚渊供应链」（供货商）",
    });
    expect(log.diff).toMatchObject({
      createdBy: "业务用户 A",
      roleLabel: "供货商",
    });
  });

  it("plans one FIELD_CHANGE log per changed card field", () => {
    const before = partyStub({
      id: "p1",
      name: "旧名",
      role: "SUPPLIER",
      contactPhone: "+852-1111",
    });
    const after = partyValuesFromForm({
      role: "INTERMEDIARY",
      name: "新名",
      contactPhone: "+852-2222",
      contactName: before.contactName,
      contactEmail: before.contactEmail,
      address: before.address,
    });
    const changes = buildPartyFieldChanges(before, after);
    expect(changes.map((c) => c.field).sort()).toEqual([
      "contactPhone",
      "name",
      "role",
    ]);

    const logs = planPartyFieldChangeLogs({
      partyId: "p1",
      actorUserId: "u1",
      actorDisplayName: "业务用户 A",
      changes,
    });

    expect(logs).toHaveLength(3);
    expect(logs.every((l) => l.eventType === "FIELD_CHANGE")).toBe(true);
    expect(logs.every((l) => l.partyId === "p1")).toBe(true);
    expect(logs.every((l) => l.actorUserId === "u1")).toBe(true);

    const roleLog = logs.find((l) => (l.diff as { field: string }).field === "role");
    expect(roleLog?.title).toBe("角色 : 供货商 -> 中介人");
    expect(roleLog?.diff).toMatchObject({
      field: "role",
      from: "SUPPLIER",
      to: "INTERMEDIARY",
      changedBy: "业务用户 A",
    });
    const nameLog = logs.find((l) => (l.diff as { field: string }).field === "name");
    expect(nameLog?.title).toBe("名称 : 旧名 -> 新名");
    const phoneLog = logs.find(
      (l) => (l.diff as { field: string }).field === "contactPhone",
    );
    expect(phoneLog?.title).toBe("电话 : +852-1111 -> +852-2222");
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
      role: "SUPPLIER",
      contactName: "王",
    });
    const after = partyValuesFromForm({
      role: "SUPPLIER",
      name: "同名",
      contactName: "王",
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
