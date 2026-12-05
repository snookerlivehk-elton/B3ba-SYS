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
import {
  buildSupplyFieldChanges,
  buildSupplyPackageChanges,
  packageHasData,
  packageValuesFromForm,
  parseSupplyStatus,
  supplyValuesFromForm,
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
  planSupplyPackageChangeLogs,
} from "@/lib/trading/updateLog";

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

  const values = supplyValuesFromForm({
    partyId: String(formData.get("partyId") || ""),
    status,
    title: String(formData.get("title") || ""),
    goodsForm: String(formData.get("goodsForm") || ""),
    brand: String(formData.get("brand") || ""),
    model: String(formData.get("model") || ""),
    quantityAvailable: String(formData.get("quantityAvailable") || ""),
    originRegion: String(formData.get("originRegion") || ""),
    originCity: String(formData.get("originCity") || ""),
    deliveryRegion: String(formData.get("deliveryRegion") || ""),
    deliveryCity: String(formData.get("deliveryCity") || ""),
    goodsCondition: String(formData.get("goodsCondition") || ""),
    templateNote: String(formData.get("templateNote") || ""),
  });

  if (!values.partyId) return formError("请选择 Party（供货商／中介人）");

  const party = await prisma.party.findUnique({ where: { id: values.partyId } });
  if (!party) return formError("找不到所选 Party");

  const pkg = packageValuesFromForm(formData);
  const packages = packageHasData(pkg) ? [pkg] : [];

  const gate = evaluateSaveGate({
    goodsForm: values.goodsForm,
    brand: values.brand,
    model: values.model,
    quantityAvailable: values.quantityAvailable,
    title: values.title,
    originRegion: values.originRegion,
    originCity: values.originCity,
    deliveryRegion: values.deliveryRegion,
    deliveryCity: values.deliveryCity,
    goodsCondition: values.goodsCondition,
    packages,
  });

  if (!gate.canSave) {
    return formError(gate.hardMessages.join("；"), {
      gateMessages: gate.hardMessages,
      softMissing: gate.missingFields,
    });
  }

  const actor = actorDisplayName(ctx);

  const offer = await prisma.$transaction(async (tx) => {
    const created = await tx.supplyOffer.create({
      data: {
        partyId: values.partyId,
        createdByUserId: ctx.userId,
        status: values.status,
        title: values.title,
        goodsForm: values.goodsForm,
        brand: values.brand,
        model: values.model,
        quantityAvailable: values.quantityAvailable,
        originRegion: values.originRegion,
        originCity: values.originCity,
        deliveryRegion: values.deliveryRegion,
        deliveryCity: values.deliveryCity,
        goodsCondition: values.goodsCondition,
        templateNote: values.templateNote,
        isIncomplete: gate.isIncomplete,
        missingFields: gate.missingFields,
        packages:
          packages.length > 0
            ? {
                create: packages.map((p, i) => ({
                  label: p.label,
                  moq: p.moq,
                  unitPriceAmount: p.unitPriceAmount,
                  currency: p.currency || "CNY",
                  sortOrder: i,
                })),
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

  const values = supplyValuesFromForm({
    partyId: String(formData.get("partyId") || ""),
    status,
    title: String(formData.get("title") || ""),
    goodsForm: String(formData.get("goodsForm") || ""),
    brand: String(formData.get("brand") || ""),
    model: String(formData.get("model") || ""),
    quantityAvailable: String(formData.get("quantityAvailable") || ""),
    originRegion: String(formData.get("originRegion") || ""),
    originCity: String(formData.get("originCity") || ""),
    deliveryRegion: String(formData.get("deliveryRegion") || ""),
    deliveryCity: String(formData.get("deliveryCity") || ""),
    goodsCondition: String(formData.get("goodsCondition") || ""),
    templateNote: String(formData.get("templateNote") || ""),
  });

  if (!values.partyId) return formError("请选择 Party（供货商／中介人）");

  const existing = await prisma.supplyOffer.findUnique({
    where: { id: supplyOfferId },
    include: { packages: true },
  });
  if (!existing) return formError("找不到该货源");

  const party = await prisma.party.findUnique({ where: { id: values.partyId } });
  if (!party) return formError("找不到所选 Party");

  const pkg = packageValuesFromForm(formData);
  const existingPrimary = existing.packages[0] ?? null;
  const submittedPackage = packageHasData(pkg);
  const existingPkg = existingPrimary
    ? {
        moq: existingPrimary.moq,
        unitPriceAmount: existingPrimary.unitPriceAmount,
        currency: existingPrimary.currency,
        label: existingPrimary.label,
      }
    : null;
  const clearPackage =
    !submittedPackage && existing.packages.length > 0 && formData.has("packageMoq");
  const nextPkg = submittedPackage ? pkg : clearPackage ? null : existingPkg;
  const packageChanges =
    submittedPackage || clearPackage
      ? buildSupplyPackageChanges(existingPkg, nextPkg)
      : [];
  const replacePackage = packageChanges.length > 0;
  const packagesForGate = submittedPackage
    ? [pkg]
    : clearPackage
      ? []
      : existing.packages.map((p) => ({
          moq: p.moq,
          unitPriceAmount: p.unitPriceAmount,
          currency: p.currency,
        }));

  const gate = evaluateSaveGate({
    goodsForm: values.goodsForm,
    brand: values.brand,
    model: values.model,
    quantityAvailable: values.quantityAvailable,
    title: values.title,
    originRegion: values.originRegion,
    originCity: values.originCity,
    deliveryRegion: values.deliveryRegion,
    deliveryCity: values.deliveryCity,
    goodsCondition: values.goodsCondition,
    packages: packagesForGate,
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

  if (changes.length === 0 && !replacePackage && !completenessChanged) {
    return { ok: true };
  }

  const actor = actorDisplayName(ctx);
  const logs = [
    ...planSupplyFieldChangeLogs({
      supplyOfferId,
      actorUserId: ctx.userId,
      actorDisplayName: actor,
      changes,
    }),
    ...planSupplyPackageChangeLogs({
      supplyOfferId,
      actorUserId: ctx.userId,
      actorDisplayName: actor,
      changes: packageChanges,
    }),
  ];

  await prisma.$transaction(async (tx) => {
    await tx.supplyOffer.update({
      where: { id: supplyOfferId },
      data: {
        partyId: values.partyId,
        status: values.status,
        title: values.title,
        goodsForm: values.goodsForm,
        brand: values.brand,
        model: values.model,
        quantityAvailable: values.quantityAvailable,
        originRegion: values.originRegion,
        originCity: values.originCity,
        deliveryRegion: values.deliveryRegion,
        deliveryCity: values.deliveryCity,
        goodsCondition: values.goodsCondition,
        templateNote: values.templateNote,
        isIncomplete: gate.isIncomplete,
        missingFields: gate.missingFields,
      },
    });

    if (replacePackage) {
      await tx.supplyPricePackage.deleteMany({ where: { supplyOfferId } });
      if (submittedPackage) {
        await tx.supplyPricePackage.create({
          data: {
            supplyOfferId,
            label: pkg.label,
            moq: pkg.moq,
            unitPriceAmount: pkg.unitPriceAmount,
            currency: pkg.currency || "CNY",
            sortOrder: 0,
          },
        });
      }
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
