"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import {
  PermissionError,
  assertCanEdit,
  canEditRecords,
} from "@/lib/trading/permissions";
import {
  buildPartyFieldChanges,
  partyValuesFromForm,
} from "@/lib/trading/partyFields";
import { appendUpdateLog } from "@/lib/trading/appendUpdateLog";
import { resolveNoteTitleTagFromForm } from "@/lib/trading/noteTitleTags";
import {
  planPartyCreatedLog,
  planPartyFieldChangeLogs,
  planPartyNoteLog,
} from "@/lib/trading/updateLog";
import { allocateNextRecordCode } from "@/lib/trading/recordCode";

export type PartyActionState = {
  error?: string;
  ok?: boolean;
};

function actorDisplayName(ctx: { name: string | null; email: string }): string {
  return ctx.name?.trim() || ctx.email;
}

function formError(message: string): PartyActionState {
  return { error: message };
}

export async function createPartyAction(
  _prev: PartyActionState,
  formData: FormData,
): Promise<PartyActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const values = partyValuesFromForm({
    name: String(formData.get("name") || ""),
    contactName: String(formData.get("contactName") || ""),
    contactPhone: String(formData.get("contactPhone") || ""),
    contactEmail: String(formData.get("contactEmail") || ""),
    address: String(formData.get("address") || ""),
    remarks: String(formData.get("remarks") || ""),
    isDisabled: formData.get("isDisabled"),
  });

  if (!values.name) return formError("请填写名称");

  const actor = actorDisplayName(ctx);

  const party = await prisma.$transaction(async (tx) => {
    const recordCode = await allocateNextRecordCode("party", tx);
    const created = await tx.party.create({
      data: {
        recordCode,
        name: values.name,
        contactName: values.contactName,
        contactPhone: values.contactPhone,
        contactEmail: values.contactEmail,
        address: values.address,
        remarks: values.remarks,
        isDisabled: values.isDisabled,
        createdByUserId: ctx.userId,
      },
    });

    await appendUpdateLog(
      planPartyCreatedLog({
        partyId: created.id,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        name: created.name,
      }),
      tx,
    );

    return created;
  });

  revalidatePath("/parties");
  redirect(`/parties/${party.id}`);
}

export async function updatePartyAction(
  _prev: PartyActionState,
  formData: FormData,
): Promise<PartyActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const partyId = String(formData.get("partyId") || "").trim();
  if (!partyId) return formError("缺少 Party id");

  const values = partyValuesFromForm({
    name: String(formData.get("name") || ""),
    contactName: String(formData.get("contactName") || ""),
    contactPhone: String(formData.get("contactPhone") || ""),
    contactEmail: String(formData.get("contactEmail") || ""),
    address: String(formData.get("address") || ""),
    remarks: String(formData.get("remarks") || ""),
    isDisabled: formData.get("isDisabled"),
  });

  if (!values.name) return formError("请填写名称");

  const existing = await prisma.party.findUnique({ where: { id: partyId } });
  if (!existing) return formError("找不到该联络人");

  const changes = buildPartyFieldChanges(existing, values);
  if (changes.length === 0) return { ok: true };

  const actor = actorDisplayName(ctx);
  const logs = planPartyFieldChangeLogs({
    partyId,
    actorUserId: ctx.userId,
    actorDisplayName: actor,
    changes,
  });

  await prisma.$transaction(async (tx) => {
    await tx.party.update({
      where: { id: partyId },
      data: {
        name: values.name,
        contactName: values.contactName,
        contactPhone: values.contactPhone,
        contactEmail: values.contactEmail,
        address: values.address,
        remarks: values.remarks,
        isDisabled: values.isDisabled,
      },
    });

    for (const log of logs) {
      await appendUpdateLog(log, tx);
    }
  });

  revalidatePath("/parties");
  revalidatePath(`/parties/${partyId}`);
  revalidatePath(`/parties/${partyId}/timeline`);
  return { ok: true };
}

export async function addPartyNoteAction(
  _prev: PartyActionState,
  formData: FormData,
): Promise<PartyActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  if (!canEditRecords(ctx)) {
    return formError("Edit permission is disabled for this user");
  }

  const partyId = String(formData.get("partyId") || "").trim();
  const body = String(formData.get("body") || "").trim();
  if (!partyId) return formError("缺少 Party id");
  if (!body) return formError("请输入日志内容");

  const titleTag = resolveNoteTitleTagFromForm(formData);

  const existing = await prisma.party.findUnique({ where: { id: partyId } });
  if (!existing) return formError("找不到该联络人");

  await appendUpdateLog(
    planPartyNoteLog({
      partyId,
      actorUserId: ctx.userId,
      actorDisplayName: actorDisplayName(ctx),
      body,
      titleTag,
    }),
  );

  revalidatePath(`/parties/${partyId}`);
  revalidatePath(`/parties/${partyId}/timeline`);
  return { ok: true };
}
