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
import { evaluateCustomerSaveGate } from "@/lib/trading/customerSaveGate";
import { buildAutoTitle } from "@/lib/trading/autoTitle";
import {
  buildCustomerFieldChanges,
  customerValuesFromFormData,
  parseCustomerStatus,
} from "@/lib/trading/customerFields";
import { CUSTOMER_STATUS_LABELS } from "@/lib/trading/statusLabels";
import { appendUpdateLog } from "@/lib/trading/appendUpdateLog";
import {
  resolveNoteTitleTagFromForm,
  resolveReminderDueAtFromForm,
} from "@/lib/trading/noteTitleTags";
import { upsertReminderFromNote } from "@/lib/trading/reminderTodo";
import {
  planCustomerCreatedLog,
  planCustomerFieldChangeLogs,
  planCustomerNoteLog,
} from "@/lib/trading/updateLog";
import { allocateNextRecordCode } from "@/lib/trading/recordCode";
import { partyAssignBlockedMessage } from "@/lib/trading/partyDisabled";

export type CustomerActionState = {
  error?: string;
  ok?: boolean;
  gateMessages?: string[];
  softMissing?: string[];
};

function actorDisplayName(ctx: { name: string | null; email: string }): string {
  return ctx.name?.trim() || ctx.email;
}

function formError(
  message: string,
  extra?: Pick<CustomerActionState, "gateMessages" | "softMissing">,
): CustomerActionState {
  return { error: message, ...extra };
}

export async function createCustomerAction(
  _prev: CustomerActionState,
  formData: FormData,
): Promise<CustomerActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const status = parseCustomerStatus(formData.get("status"));
  if (!status) return formError("请选择状态：实客／一般／封存");

  const values = customerValuesFromFormData(formData, status);
  values.title =
    buildAutoTitle({
      packageTag: values.packageTag,
      brand: values.brand,
      model: values.model,
      nicLabel: values.nicLabel,
      tradeLocations: values.tradeLocations,
      currencies: values.currencies,
    }) || "客源";

  if (!values.partyId) return formError("请选择联络人");

  const party = await prisma.party.findUnique({ where: { id: values.partyId } });
  if (!party) return formError("找不到所选 Party");
  const createPartyBlocked = partyAssignBlockedMessage(party, {
    selectedPartyId: values.partyId,
  });
  if (createPartyBlocked) return formError(createPartyBlocked);

  const gate = evaluateCustomerSaveGate({
    packageTag: values.packageTag,
    tradeLocations: values.tradeLocations,
    brand: values.brand,
    model: values.model,
    nicLabel: values.nicLabel,
    paymentMethods: values.paymentMethods,
    currencies: values.currencies,
    targetPrice: values.targetPrice,
    needsOfflineCollect: values.needsOfflineCollect,
    templateNote: values.templateNote,
    title: values.title,
  });

  if (!gate.canSave) {
    return formError(gate.hardMessages.join("；"), {
      gateMessages: gate.hardMessages,
      softMissing: gate.missingFields,
    });
  }

  const actor = actorDisplayName(ctx);

  const lead = await prisma.$transaction(async (tx) => {
    const recordCode = await allocateNextRecordCode("customer", tx);
    const created = await tx.customerLead.create({
      data: {
        recordCode,
        partyId: values.partyId,
        createdByUserId: ctx.userId,
        status: values.status,
        packageTag: values.packageTag,
        title: values.title,
        tradeLocations: values.tradeLocations,
        brand: values.brand,
        model: values.model,
        nicLabel: values.nicLabel,
        paymentMethods: values.paymentMethods,
        currencies: values.currencies,
        targetPrice: values.targetPrice,
        needsOfflineCollect: values.needsOfflineCollect,
        templateNote: values.templateNote,
        isIncomplete: gate.isIncomplete,
        missingFields: gate.missingFields,
      },
    });

    await appendUpdateLog(
      planCustomerCreatedLog({
        customerLeadId: created.id,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        title: created.title,
        statusLabel: CUSTOMER_STATUS_LABELS[created.status],
        partyName: party.name,
        isIncomplete: created.isIncomplete,
      }),
      tx,
    );

    return created;
  });

  revalidatePath("/customers");
  redirect(`/customers/${lead.id}`);
}

export async function updateCustomerAction(
  _prev: CustomerActionState,
  formData: FormData,
): Promise<CustomerActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const customerLeadId = String(formData.get("customerLeadId") || "").trim();
  if (!customerLeadId) return formError("缺少客源 id");

  const status = parseCustomerStatus(formData.get("status"));
  if (!status) return formError("请选择状态：实客／一般／封存");

  const values = customerValuesFromFormData(formData, status);
  values.title =
    buildAutoTitle({
      packageTag: values.packageTag,
      brand: values.brand,
      model: values.model,
      nicLabel: values.nicLabel,
      tradeLocations: values.tradeLocations,
      currencies: values.currencies,
    }) || "客源";

  if (!values.partyId) return formError("请选择联络人");

  const existing = await prisma.customerLead.findUnique({
    where: { id: customerLeadId },
  });
  if (!existing) return formError("找不到该客源");

  const party = await prisma.party.findUnique({ where: { id: values.partyId } });
  if (!party) return formError("找不到所选 Party");
  const updatePartyBlocked = partyAssignBlockedMessage(party, {
    currentPartyId: existing.partyId,
    selectedPartyId: values.partyId,
  });
  if (updatePartyBlocked) return formError(updatePartyBlocked);

  const gate = evaluateCustomerSaveGate({
    packageTag: values.packageTag,
    tradeLocations: values.tradeLocations,
    brand: values.brand,
    model: values.model,
    nicLabel: values.nicLabel,
    paymentMethods: values.paymentMethods,
    currencies: values.currencies,
    targetPrice: values.targetPrice,
    needsOfflineCollect: values.needsOfflineCollect,
    templateNote: values.templateNote,
    title: values.title,
  });

  if (!gate.canSave) {
    return formError(gate.hardMessages.join("；"), {
      gateMessages: gate.hardMessages,
      softMissing: gate.missingFields,
    });
  }

  const partyNameById = new Map([[party.id, party.name]]);
  if (existing.partyId !== values.partyId) {
    const oldParty = await prisma.party.findUnique({
      where: { id: existing.partyId },
    });
    if (oldParty) partyNameById.set(oldParty.id, oldParty.name);
  }

  const changes = buildCustomerFieldChanges(existing, values, partyNameById);
  const completenessChanged =
    existing.isIncomplete !== gate.isIncomplete ||
    existing.missingFields.join(",") !== gate.missingFields.join(",");

  if (changes.length === 0 && !completenessChanged) {
    return { ok: true };
  }

  const actor = actorDisplayName(ctx);
  const logs = planCustomerFieldChangeLogs({
    customerLeadId,
    actorUserId: ctx.userId,
    actorDisplayName: actor,
    changes,
  });

  await prisma.$transaction(async (tx) => {
    await tx.customerLead.update({
      where: { id: customerLeadId },
      data: {
        partyId: values.partyId,
        status: values.status,
        packageTag: values.packageTag,
        title: values.title,
        tradeLocations: values.tradeLocations,
        brand: values.brand,
        model: values.model,
        nicLabel: values.nicLabel,
        paymentMethods: values.paymentMethods,
        currencies: values.currencies,
        targetPrice: values.targetPrice,
        needsOfflineCollect: values.needsOfflineCollect,
        templateNote: values.templateNote,
        isIncomplete: gate.isIncomplete,
        missingFields: gate.missingFields,
      },
    });

    for (const log of logs) {
      await appendUpdateLog(log, tx);
    }
  });

  revalidatePath("/customers");
  revalidatePath(`/customers/${customerLeadId}`);
  revalidatePath(`/customers/${customerLeadId}/timeline`);
  revalidatePath("/todos");
  return {
    ok: true,
    softMissing: gate.isIncomplete ? gate.missingFields : undefined,
  };
}

export async function addCustomerNoteAction(
  _prev: CustomerActionState,
  formData: FormData,
): Promise<CustomerActionState> {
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

  const customerLeadId = String(formData.get("customerLeadId") || "").trim();
  const body = String(formData.get("body") || "").trim();
  if (!customerLeadId) return formError("缺少客源 id");
  if (!body) return formError("请输入日志内容");

  const titleTag = resolveNoteTitleTagFromForm(formData);
  const reminderDueAt = resolveReminderDueAtFromForm(formData);
  const remindRaw = String(formData.get("remindInDays") || "").trim();
  if (remindRaw && !reminderDueAt) {
    return formError("提醒天数须为 1–365 的整数");
  }

  const existing = await prisma.customerLead.findUnique({
    where: { id: customerLeadId },
  });
  if (!existing) return formError("找不到该客源");

  const actor = actorDisplayName(ctx);
  const planned = planCustomerNoteLog({
    customerLeadId,
    actorUserId: ctx.userId,
    actorDisplayName: actor,
    body,
    titleTag,
    reminderDueAt,
  });
  const entry = await appendUpdateLog(planned);

  if (reminderDueAt) {
    await upsertReminderFromNote({
      timelineEntryId: entry.id,
      customerLeadId,
      createdByUserId: ctx.userId,
      titleTag,
      title: planned.title ?? `提醒 · ${actor}`,
      body,
      dueAt: reminderDueAt,
    });
  }

  revalidatePath(`/customers/${customerLeadId}`);
  revalidatePath(`/customers/${customerLeadId}/timeline`);
  revalidatePath("/todos");
  return { ok: true };
}
