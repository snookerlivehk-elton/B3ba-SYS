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
import { evaluateSaveGate } from "@/lib/trading/saveGate";
import { buildAutoTitle } from "@/lib/trading/autoTitle";
import {
  buildSupplyFieldChanges,
  packageHasOfferPricing,
  parseSupplyStatus,
  primaryPackageFromOffer,
  supplyValuesFromFormData,
} from "@/lib/trading/supplyFields";
import { SUPPLY_STATUS_LABELS } from "@/lib/trading/statusLabels";
import { appendUpdateLog } from "@/lib/trading/appendUpdateLog";
import {
  resolveNoteTitleTagFromForm,
  resolveReminderDueAtFromForm,
} from "@/lib/trading/noteTitleTags";
import { upsertReminderFromNote } from "@/lib/trading/reminderTodo";
import {
  planSupplyCreatedLog,
  planSupplyFieldChangeLogs,
  planSupplyNoteLog,
} from "@/lib/trading/updateLog";
import { allocateNextRecordCode } from "@/lib/trading/recordCode";
import { partyAssignBlockedMessage } from "@/lib/trading/partyDisabled";

export type SupplyActionState = {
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
  extra?: Pick<SupplyActionState, "gateMessages" | "softMissing">,
): SupplyActionState {
  return { error: message, ...extra };
}

export async function createSupplyAction(
  _prev: SupplyActionState,
  formData: FormData,
): Promise<SupplyActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const status = parseSupplyStatus(formData.get("status"));
  if (!status) return formError("请选择状态：在售／热门／已售／封存");

  const values = supplyValuesFromFormData(formData, status);
  values.title = buildAutoTitle({
    packageTag: values.packageTag,
    brand: values.brand,
    model: values.model,
    nicLabel: values.nicLabel,
    tradeLocations: values.tradeLocations,
    quoteMin: values.quoteMin,
    quoteMax: values.quoteMax,
    currencies: values.currencies,
  });

  if (!values.partyId) return formError("请选择联络人");

  const party = await prisma.party.findUnique({ where: { id: values.partyId } });
  if (!party) return formError("找不到所选 Party");
  const createPartyBlocked = partyAssignBlockedMessage(party, {
    selectedPartyId: values.partyId,
  });
  if (createPartyBlocked) return formError(createPartyBlocked);

  const gate = evaluateSaveGate({
    packageTag: values.packageTag,
    brand: values.brand,
    model: values.model,
    quantityAvailable: values.quantityAvailable,
    moq: values.moq,
    tradeLocations: values.tradeLocations,
    nicLabel: values.nicLabel,
    paymentMethods: values.paymentMethods,
    currencies: values.currencies,
    costMin: values.costMin,
    costMax: values.costMax,
    quoteMin: values.quoteMin,
    quoteMax: values.quoteMax,
    offlineCollect: values.offlineCollect,
    templateNote: values.templateNote,
  });

  if (!gate.canSave) {
    return formError(gate.hardMessages.join("；"), {
      gateMessages: gate.hardMessages,
      softMissing: gate.missingFields,
    });
  }

  const actor = actorDisplayName(ctx);
  const pkg = primaryPackageFromOffer(values);
  const createPackage = packageHasOfferPricing(values);

  const offer = await prisma.$transaction(async (tx) => {
    const recordCode = await allocateNextRecordCode("supply", tx);
    const created = await tx.supplyOffer.create({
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
        quantityAvailable: values.quantityAvailable,
        moq: values.moq,
        paymentMethods: values.paymentMethods,
        currencies: values.currencies,
        costMin: values.costMin,
        costMax: values.costMax,
        quoteMin: values.quoteMin,
        quoteMax: values.quoteMax,
        offlineCollect: values.offlineCollect,
        templateNote: values.templateNote,
        spotOrForward: values.packageTag ?? undefined,
        isIncomplete: gate.isIncomplete,
        missingFields: gate.missingFields,
        packages: createPackage
          ? {
              create: {
                label: pkg.label,
                moq: pkg.moq,
                unitPriceAmount: pkg.unitPriceAmount,
                unitPriceQuote: pkg.unitPriceAmount,
                currency: pkg.currency,
                paymentMethod: pkg.paymentMethod,
                sortOrder: 0,
              },
            }
          : undefined,
      },
    });

    await appendUpdateLog(
      planSupplyCreatedLog({
        supplyOfferId: created.id,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        title: created.title,
        statusLabel: SUPPLY_STATUS_LABELS[created.status],
        partyName: party.name,
        isIncomplete: created.isIncomplete,
      }),
      tx,
    );

    return created;
  });

  revalidatePath("/supplies");
  redirect(`/supplies/${offer.id}`);
}

export async function updateSupplyAction(
  _prev: SupplyActionState,
  formData: FormData,
): Promise<SupplyActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const supplyOfferId = String(formData.get("supplyOfferId") || "").trim();
  if (!supplyOfferId) return formError("缺少货源 id");

  const status = parseSupplyStatus(formData.get("status"));
  if (!status) return formError("请选择状态：在售／热门／已售／封存");

  const values = supplyValuesFromFormData(formData, status);
  values.title = buildAutoTitle({
    packageTag: values.packageTag,
    brand: values.brand,
    model: values.model,
    nicLabel: values.nicLabel,
    tradeLocations: values.tradeLocations,
    quoteMin: values.quoteMin,
    quoteMax: values.quoteMax,
    currencies: values.currencies,
  });

  if (!values.partyId) return formError("请选择联络人");

  const existing = await prisma.supplyOffer.findUnique({
    where: { id: supplyOfferId },
    include: { packages: { orderBy: { sortOrder: "asc" } } },
  });
  if (!existing) return formError("找不到该货源");

  const party = await prisma.party.findUnique({ where: { id: values.partyId } });
  if (!party) return formError("找不到所选 Party");
  const updatePartyBlocked = partyAssignBlockedMessage(party, {
    currentPartyId: existing.partyId,
    selectedPartyId: values.partyId,
  });
  if (updatePartyBlocked) return formError(updatePartyBlocked);

  const gate = evaluateSaveGate({
    packageTag: values.packageTag,
    brand: values.brand,
    model: values.model,
    quantityAvailable: values.quantityAvailable,
    moq: values.moq,
    tradeLocations: values.tradeLocations,
    nicLabel: values.nicLabel,
    paymentMethods: values.paymentMethods,
    currencies: values.currencies,
    costMin: values.costMin,
    costMax: values.costMax,
    quoteMin: values.quoteMin,
    quoteMax: values.quoteMax,
    offlineCollect: values.offlineCollect,
    templateNote: values.templateNote,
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

  const changes = buildSupplyFieldChanges(existing, values, partyNameById);
  const completenessChanged =
    existing.isIncomplete !== gate.isIncomplete ||
    existing.missingFields.join(",") !== gate.missingFields.join(",");

  if (changes.length === 0 && !completenessChanged) {
    return { ok: true };
  }

  const actor = actorDisplayName(ctx);
  const logs = planSupplyFieldChangeLogs({
    supplyOfferId,
    actorUserId: ctx.userId,
    actorDisplayName: actor,
    changes,
  });
  const pkg = primaryPackageFromOffer(values);

  await prisma.$transaction(async (tx) => {
    await tx.supplyOffer.update({
      where: { id: supplyOfferId },
      data: {
        partyId: values.partyId,
        status: values.status,
        packageTag: values.packageTag,
        title: values.title,
        tradeLocations: values.tradeLocations,
        brand: values.brand,
        model: values.model,
        nicLabel: values.nicLabel,
        quantityAvailable: values.quantityAvailable,
        moq: values.moq,
        paymentMethods: values.paymentMethods,
        currencies: values.currencies,
        costMin: values.costMin,
        costMax: values.costMax,
        quoteMin: values.quoteMin,
        quoteMax: values.quoteMax,
        offlineCollect: values.offlineCollect,
        templateNote: values.templateNote,
        spotOrForward: values.packageTag ?? undefined,
        isIncomplete: gate.isIncomplete,
        missingFields: gate.missingFields,
      },
    });

    await tx.supplyPricePackage.deleteMany({ where: { supplyOfferId } });
    if (packageHasOfferPricing(values)) {
      await tx.supplyPricePackage.create({
        data: {
          supplyOfferId,
          label: pkg.label,
          moq: pkg.moq,
          unitPriceAmount: pkg.unitPriceAmount,
          unitPriceQuote: pkg.unitPriceAmount,
          currency: pkg.currency,
          paymentMethod: pkg.paymentMethod,
          sortOrder: 0,
        },
      });
    }

    for (const log of logs) {
      await appendUpdateLog(log, tx);
    }
  });

  revalidatePath("/supplies");
  revalidatePath(`/supplies/${supplyOfferId}`);
  revalidatePath(`/supplies/${supplyOfferId}/timeline`);
  revalidatePath("/todos");
  return {
    ok: true,
    softMissing: gate.isIncomplete ? gate.missingFields : undefined,
  };
}

export async function addSupplyNoteAction(
  _prev: SupplyActionState,
  formData: FormData,
): Promise<SupplyActionState> {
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

  const supplyOfferId = String(formData.get("supplyOfferId") || "").trim();
  const body = String(formData.get("body") || "").trim();
  if (!supplyOfferId) return formError("缺少货源 id");
  if (!body) return formError("请输入日志内容");

  const titleTag = resolveNoteTitleTagFromForm(formData);
  const reminderDueAt = resolveReminderDueAtFromForm(formData);
  const remindRaw = String(formData.get("remindInDays") || "").trim();
  if (remindRaw && !reminderDueAt) {
    return formError("提醒天数须为 1–365 的整数");
  }

  const existing = await prisma.supplyOffer.findUnique({
    where: { id: supplyOfferId },
  });
  if (!existing) return formError("找不到该货源");

  const actor = actorDisplayName(ctx);
  const planned = planSupplyNoteLog({
    supplyOfferId,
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
      supplyOfferId,
      createdByUserId: ctx.userId,
      titleTag,
      title: planned.title ?? `提醒 · ${actor}`,
      body,
      dueAt: reminderDueAt,
    });
  }

  revalidatePath(`/supplies/${supplyOfferId}`);
  revalidatePath(`/supplies/${supplyOfferId}/timeline`);
  revalidatePath("/todos");
  return { ok: true };
}
