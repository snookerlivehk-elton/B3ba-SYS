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
import { appendDealUpdateLog } from "@/lib/trading/appendDealUpdateLog";
import { appendUpdateLog } from "@/lib/trading/appendUpdateLog";
import {
  customerDisplayLabel,
  parseDealStatus,
  supplyDisplayLabel,
} from "@/lib/trading/dealLabels";
import { resolveNoteTitleTag } from "@/lib/trading/noteTitleTags";
import {
  planDealCreatedLog,
  planDealNoteLog,
  planDealStatusChangeLog,
  planSyncedLinkedNotes,
} from "@/lib/trading/dealUpdateLog";

export type DealActionState = {
  error?: string;
  ok?: boolean;
};

function actorDisplayName(ctx: { name: string | null; email: string }): string {
  return ctx.name?.trim() || ctx.email;
}

function formError(message: string): DealActionState {
  return { error: message };
}

function uniqueIds(raw: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of raw) {
    const trimmed = id.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

function revalidateDealPaths(args: {
  dealId: string;
  supplyOfferId: string;
  customerLeadIds: string[];
}) {
  revalidatePath(`/deals/${args.dealId}`);
  revalidatePath(`/supplies/${args.supplyOfferId}`);
  revalidatePath(`/supplies/${args.supplyOfferId}/timeline`);
  for (const customerLeadId of args.customerLeadIds) {
    revalidatePath(`/customers/${customerLeadId}`);
    revalidatePath(`/customers/${customerLeadId}/timeline`);
  }
}

/**
 * Create one Deal line per (supply × customer) pair.
 * - from-supply: 1 supply × N customers → N lines
 * - from-customer: M supplies × 1 customer → M lines
 * Redirects to the single deal, or to the supply／customer hub when count > 1.
 */
export async function createDealAction(
  _prev: DealActionState,
  formData: FormData,
): Promise<DealActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const supplyOfferIds = uniqueIds([
    ...formData.getAll("supplyOfferIds").map(String),
    String(formData.get("supplyOfferId") || ""),
  ]);
  const customerLeadIds = uniqueIds(
    formData.getAll("customerLeadIds").map(String),
  );
  const fromCustomerId = String(formData.get("fromCustomerId") || "").trim();

  if (supplyOfferIds.length === 0) return formError("请至少选择一笔货源");
  if (customerLeadIds.length === 0) return formError("请至少选择一位客源");

  const supplies = await prisma.supplyOffer.findMany({
    where: { id: { in: supplyOfferIds } },
    select: { id: true, title: true, brand: true, model: true },
  });
  if (supplies.length !== supplyOfferIds.length) {
    return formError("部分货源不存在，请重新选择");
  }

  const customers = await prisma.customerLead.findMany({
    where: { id: { in: customerLeadIds } },
    select: { id: true, title: true, companyName: true },
  });
  if (customers.length !== customerLeadIds.length) {
    return formError("部分客源不存在，请重新选择");
  }

  const actor = actorDisplayName(ctx);
  const supplyById = new Map(
    supplies.map((s) => [s.id, supplyDisplayLabel(s)] as const),
  );
  const customerById = new Map(
    customers.map((c) => [c.id, customerDisplayLabel(c)] as const),
  );

  type CreatedPair = { dealId: string; supplyOfferId: string };
  const created = await prisma.$transaction(async (tx) => {
    const pairs: CreatedPair[] = [];
    for (const supplyOfferId of supplyOfferIds) {
      const supplyLabel = supplyById.get(supplyOfferId) || "无标题货源";
      for (const customerLeadId of customerLeadIds) {
        const customerLabel =
          customerById.get(customerLeadId) || "无标题客源";
        const row = await tx.deal.create({
          data: {
            supplyOfferId,
            status: "CONTINUE",
            createdByUserId: ctx.userId,
            participants: {
              create: { customerLeadId },
            },
          },
        });

        await appendDealUpdateLog(
          planDealCreatedLog({
            dealId: row.id,
            actorUserId: ctx.userId,
            actorDisplayName: actor,
            supplyLabel,
            customerLabels: [customerLabel],
          }),
          tx,
        );

        pairs.push({ dealId: row.id, supplyOfferId });
      }
    }
    return pairs;
  });

  for (const pair of created) {
    revalidateDealPaths({
      dealId: pair.dealId,
      supplyOfferId: pair.supplyOfferId,
      customerLeadIds,
    });
  }

  if (created.length === 1) {
    redirect(`/deals/${created[0].dealId}`);
  }

  // Hub: originating customer, or the single supply when N customers from one supply
  if (fromCustomerId) {
    redirect(`/customers/${fromCustomerId}`);
  }
  if (supplyOfferIds.length === 1) {
    redirect(`/supplies/${supplyOfferIds[0]}`);
  }
  redirect(`/supplies/${created[0].supplyOfferId}`);
}

export async function addDealNoteAction(
  _prev: DealActionState,
  formData: FormData,
): Promise<DealActionState> {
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

  const dealId = String(formData.get("dealId") || "").trim();
  const body = String(formData.get("body") || "").trim();
  if (!dealId) return formError("缺少洽谈 id");
  if (!body) return formError("请输入日志内容");

  const titleTag = resolveNoteTitleTag({
    titleTag: String(formData.get("titleTag") || ""),
    titleTagCustom: String(formData.get("titleTagCustom") || ""),
  });
  const syncToLinked = formData.get("syncToLinked") === "on";

  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    include: {
      participants: { select: { customerLeadId: true } },
    },
  });
  if (!deal) return formError("找不到该洽谈");

  const customerLeadId = deal.participants[0]?.customerLeadId;
  if (!customerLeadId) {
    return formError("该洽谈缺少客源，无法写日志");
  }

  const actor = actorDisplayName(ctx);
  // Per-customer line: sync only this supply + this one customer
  const customerLeadIds = [customerLeadId];

  await prisma.$transaction(async (tx) => {
    await appendDealUpdateLog(
      planDealNoteLog({
        dealId,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        body,
        titleTag,
        syncToLinked,
      }),
      tx,
    );

    if (syncToLinked) {
      const mirrors = planSyncedLinkedNotes({
        dealId,
        supplyOfferId: deal.supplyOfferId,
        customerLeadIds,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        body,
        titleTag,
      });
      for (const mirror of mirrors) {
        await appendUpdateLog(
          {
            subjectType: mirror.subjectType,
            supplyOfferId: mirror.supplyOfferId,
            customerLeadId: mirror.customerLeadId,
            eventType: mirror.eventType,
            actorUserId: mirror.actorUserId,
            actorDisplayName: mirror.actorDisplayName,
            title: mirror.title,
            body: mirror.body,
            titleTag: mirror.titleTag,
            relatedEntityType: mirror.relatedEntityType,
            relatedEntityId: mirror.relatedEntityId,
            diff: mirror.diff,
          },
          tx,
        );
      }
    }
  });

  revalidateDealPaths({
    dealId,
    supplyOfferId: deal.supplyOfferId,
    customerLeadIds,
  });
  return { ok: true };
}

export async function updateDealStatusAction(
  _prev: DealActionState,
  formData: FormData,
): Promise<DealActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const dealId = String(formData.get("dealId") || "").trim();
  const status = parseDealStatus(formData.get("status"));
  if (!dealId) return formError("缺少洽谈 id");
  if (!status) return formError("请选择状态：继续／终止");

  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    include: {
      participants: { select: { customerLeadId: true } },
    },
  });
  if (!deal) return formError("找不到该洽谈");

  if (deal.status === status) {
    return { ok: true };
  }

  const actor = actorDisplayName(ctx);
  const customerLeadId = deal.participants[0]?.customerLeadId;
  const customerLeadIds = customerLeadId ? [customerLeadId] : [];

  await prisma.$transaction(async (tx) => {
    await tx.deal.update({
      where: { id: dealId },
      data: { status },
    });
    await appendDealUpdateLog(
      planDealStatusChangeLog({
        dealId,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        from: deal.status,
        to: status,
      }),
      tx,
    );
  });

  revalidateDealPaths({
    dealId,
    supplyOfferId: deal.supplyOfferId,
    customerLeadIds,
  });
  return { ok: true };
}
