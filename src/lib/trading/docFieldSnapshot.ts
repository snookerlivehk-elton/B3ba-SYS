/**
 * Build plain-text field snapshots for AI document generation prompts (P2).
 * Pulls parties／package／locations／prices／payment／remarks from linked supply／customer.
 */

import { prisma } from "@/lib/db";
import {
  formatPriceRangeWan,
  formatSupplyFieldValue,
  SUPPLY_EDITABLE_FIELDS,
  SUPPLY_FIELD_LABELS,
  type SupplyEditableField,
} from "./supplyFields";
import {
  CUSTOMER_EDITABLE_FIELDS,
  CUSTOMER_FIELD_LABELS,
  formatCustomerFieldValue,
  type CustomerEditableField,
} from "./customerFields";
import { customerDisplayLabel, supplyDisplayLabel } from "./dealLabels";

function line(label: string, value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  if (!v || v === "（空）") return null;
  return `${label}：${v}`;
}

function partyBlock(party: {
  name: string;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  remarks?: string | null;
}): string[] {
  const rows = [
    line("名称", party.name),
    line("联络人", party.contactName),
    line("电话", party.contactPhone),
    line("电邮", party.contactEmail),
    line("备注", party.remarks),
  ].filter((r): r is string => Boolean(r));
  return rows.length ? ["【Party／联络人】", ...rows] : [];
}

/** Pure formatter for tests — supply master fields + party. */
export function formatSupplyDocSnapshot(args: {
  title?: string | null;
  status: Parameters<typeof formatSupplyFieldValue>[1];
  packageTag: Parameters<typeof formatSupplyFieldValue>[1];
  tradeLocations: string[];
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  quantityAvailable?: number | null;
  moq?: number | null;
  paymentMethods: string[];
  currencies: string[];
  costMin?: number | null;
  costMax?: number | null;
  quoteMin?: number | null;
  quoteMax?: number | null;
  offlineCollect: boolean;
  templateNote?: string | null;
  party: {
    id: string;
    name: string;
    contactName?: string | null;
    contactPhone?: string | null;
    contactEmail?: string | null;
    remarks?: string | null;
  };
}): string {
  const partyMap = new Map([[args.party.id, args.party.name]]);
  const values: Record<SupplyEditableField, unknown> = {
    partyId: args.party.id,
    status: args.status,
    packageTag: args.packageTag,
    title: args.title ?? null,
    tradeLocations: args.tradeLocations,
    brand: args.brand ?? null,
    model: args.model ?? null,
    nicLabel: args.nicLabel ?? null,
    quantityAvailable: args.quantityAvailable ?? null,
    moq: args.moq ?? null,
    paymentMethods: args.paymentMethods,
    currencies: args.currencies,
    costMin: args.costMin ?? null,
    costMax: args.costMax ?? null,
    quoteMin: args.quoteMin ?? null,
    quoteMax: args.quoteMax ?? null,
    offlineCollect: args.offlineCollect,
    templateNote: args.templateNote ?? null,
  };

  const fieldLines: string[] = [];
  for (const field of SUPPLY_EDITABLE_FIELDS) {
    if (field === "partyId") continue;
    if (field === "costMin" || field === "costMax") continue;
    if (field === "quoteMin" || field === "quoteMax") continue;
    const formatted = formatSupplyFieldValue(field, values[field], partyMap);
    const row = line(SUPPLY_FIELD_LABELS[field], formatted);
    if (row) fieldLines.push(row);
  }

  const currencyLabel = args.currencies.join("、") || "CNY";
  const cost = formatPriceRangeWan(args.costMin, args.costMax, currencyLabel);
  const quote = formatPriceRangeWan(args.quoteMin, args.quoteMax, currencyLabel);
  if (cost) fieldLines.push(`成本：${cost}`);
  if (quote) fieldLines.push(`原单价：${quote}`);

  const header = `【货源】${supplyDisplayLabel(args)}`;
  return [header, ...partyBlock(args.party), "【字段】", ...fieldLines].join(
    "\n",
  );
}

/** Pure formatter for tests — customer master fields + party. */
export function formatCustomerDocSnapshot(args: {
  title?: string | null;
  companyName?: string | null;
  status: Parameters<typeof formatCustomerFieldValue>[1];
  packageTag: Parameters<typeof formatCustomerFieldValue>[1];
  tradeLocations: string[];
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  paymentMethods: string[];
  currencies: string[];
  needsOfflineCollect: boolean;
  templateNote?: string | null;
  targetPrice?: number | null;
  quantityMin?: number | null;
  quantityMax?: number | null;
  party: {
    id: string;
    name: string;
    contactName?: string | null;
    contactPhone?: string | null;
    contactEmail?: string | null;
    remarks?: string | null;
  };
}): string {
  const partyMap = new Map([[args.party.id, args.party.name]]);
  const values: Record<CustomerEditableField, unknown> = {
    partyId: args.party.id,
    status: args.status,
    packageTag: args.packageTag,
    title: args.title ?? "",
    tradeLocations: args.tradeLocations,
    brand: args.brand ?? null,
    model: args.model ?? null,
    nicLabel: args.nicLabel ?? null,
    paymentMethods: args.paymentMethods,
    currencies: args.currencies,
    targetPrice: args.targetPrice ?? null,
    needsOfflineCollect: args.needsOfflineCollect,
    templateNote: args.templateNote ?? null,
  };

  const fieldLines: string[] = [];
  for (const field of CUSTOMER_EDITABLE_FIELDS) {
    if (field === "partyId") continue;
    const formatted = formatCustomerFieldValue(field, values[field], partyMap);
    const row = line(CUSTOMER_FIELD_LABELS[field], formatted);
    if (row) fieldLines.push(row);
  }

  // targetPrice rendered via CUSTOMER_EDITABLE_FIELDS (金额)
  if (args.quantityMin != null || args.quantityMax != null) {
    const q =
      args.quantityMin != null &&
      args.quantityMax != null &&
      args.quantityMin !== args.quantityMax
        ? `${args.quantityMin} – ${args.quantityMax}`
        : String(args.quantityMin ?? args.quantityMax);
    fieldLines.push(`数量：${q}`);
  }

  const header = `【客源】${customerDisplayLabel(args)}`;
  return [header, ...partyBlock(args.party), "【字段】", ...fieldLines].join(
    "\n",
  );
}

export type DocLinkedSnapshot = {
  supplyOfferId: string | null;
  customerLeadId: string | null;
  text: string;
  supplyLabel: string | null;
  customerLabel: string | null;
};

/**
 * Load optional supply／customer and build a combined prompt snapshot.
 * Missing ids are ignored; invalid ids return an error string for the action.
 */
export async function loadDocLinkedSnapshot(args: {
  supplyOfferId?: string | null;
  customerLeadId?: string | null;
}): Promise<
  | { ok: true; snapshot: DocLinkedSnapshot }
  | { ok: false; error: string }
> {
  const supplyOfferId = args.supplyOfferId?.trim() || null;
  const customerLeadId = args.customerLeadId?.trim() || null;

  if (!supplyOfferId && !customerLeadId) {
    return {
      ok: true,
      snapshot: {
        supplyOfferId: null,
        customerLeadId: null,
        text: "",
        supplyLabel: null,
        customerLabel: null,
      },
    };
  }

  const [supply, customer] = await Promise.all([
    supplyOfferId
      ? prisma.supplyOffer.findUnique({
          where: { id: supplyOfferId },
          include: {
            party: {
              select: {
                id: true,
                name: true,
                contactName: true,
                contactPhone: true,
                contactEmail: true,
                remarks: true,
              },
            },
          },
        })
      : Promise.resolve(null),
    customerLeadId
      ? prisma.customerLead.findUnique({
          where: { id: customerLeadId },
          include: {
            party: {
              select: {
                id: true,
                name: true,
                contactName: true,
                contactPhone: true,
                contactEmail: true,
                remarks: true,
              },
            },
          },
        })
      : Promise.resolve(null),
  ]);

  if (supplyOfferId && !supply) {
    return { ok: false, error: "所选货源不存在" };
  }
  if (customerLeadId && !customer) {
    return { ok: false, error: "所选客源不存在" };
  }

  const parts: string[] = [];
  let supplyLabel: string | null = null;
  let customerLabel: string | null = null;

  if (supply) {
    supplyLabel = supplyDisplayLabel(supply);
    parts.push(
      formatSupplyDocSnapshot({
        title: supply.title,
        status: supply.status,
        packageTag: supply.packageTag,
        tradeLocations: supply.tradeLocations,
        brand: supply.brand,
        model: supply.model,
        nicLabel: supply.nicLabel,
        quantityAvailable: supply.quantityAvailable,
        moq: supply.moq,
        paymentMethods: supply.paymentMethods,
        currencies: supply.currencies,
        costMin: supply.costMin,
        costMax: supply.costMax,
        quoteMin: supply.quoteMin,
        quoteMax: supply.quoteMax,
        offlineCollect: supply.offlineCollect,
        templateNote: supply.templateNote,
        party: supply.party,
      }),
    );
  }

  if (customer) {
    customerLabel = customerDisplayLabel(customer);
    parts.push(
      formatCustomerDocSnapshot({
        title: customer.title,
        companyName: customer.companyName,
        status: customer.status,
        packageTag: customer.packageTag,
        tradeLocations: customer.tradeLocations,
        brand: customer.brand,
        model: customer.model,
        nicLabel: customer.nicLabel,
        paymentMethods: customer.paymentMethods,
        currencies: customer.currencies,
        needsOfflineCollect: customer.needsOfflineCollect,
        templateNote: customer.templateNote,
        targetPrice: customer.targetPrice,
        quantityMin: customer.quantityMin,
        quantityMax: customer.quantityMax,
        party: customer.party,
      }),
    );
  }

  return {
    ok: true,
    snapshot: {
      supplyOfferId: supply?.id ?? null,
      customerLeadId: customer?.id ?? null,
      text: parts.join("\n\n"),
      supplyLabel,
      customerLabel,
    },
  };
}
