import { prisma } from "@/lib/db";
import { mergeFieldLexicon, type FieldLexicon } from "./fieldLexicon";
import { DEFAULT_PAYMENT_METHOD_CODES } from "./settingsTradeTerms";
import { TRADE_LOCATION_OPTIONS } from "./tradeLocations";

/** Distinct historical answers + TradeTermDict payment codes for forms / AI. */
export async function loadFieldLexicon(): Promise<FieldLexicon> {
  const [supplies, customers, tradeTerms] = await Promise.all([
    prisma.supplyOffer.findMany({
      select: {
        brand: true,
        model: true,
        nicLabel: true,
      },
      take: 500,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.customerLead.findMany({
      select: {
        brand: true,
        model: true,
        nicLabel: true,
      },
      take: 500,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.tradeTermDict.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
      select: { code: true },
    }),
  ]);

  const brands = [
    ...supplies.map((s) => s.brand),
    ...customers.map((c) => c.brand),
  ];
  const models = [
    ...supplies.map((s) => s.model),
    ...customers.map((c) => c.model),
  ];
  const nicLabels = [
    ...supplies.map((s) => s.nicLabel),
    ...customers.map((c) => c.nicLabel),
  ];

  const paymentMethods =
    tradeTerms.length > 0
      ? tradeTerms.map((t) => t.code)
      : [...DEFAULT_PAYMENT_METHOD_CODES];

  return mergeFieldLexicon(
    {
      brands: [],
      models: [],
      nicLabels: [],
      tradeLocations: [...TRADE_LOCATION_OPTIONS],
      paymentMethods,
    },
    {
      brands: brands.filter(Boolean) as string[],
      models: models.filter(Boolean) as string[],
      nicLabels: nicLabels.filter(Boolean) as string[],
    },
  );
}
