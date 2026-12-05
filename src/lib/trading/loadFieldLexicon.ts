import { prisma } from "@/lib/db";
import {
  emptyFieldLexicon,
  flattenStringArrays,
  mergeFieldLexicon,
  type FieldLexicon,
} from "./fieldLexicon";

/** Distinct historical answers per field for dropdowns + AI lexicon. */
export async function loadFieldLexicon(): Promise<FieldLexicon> {
  const [supplies, customers] = await Promise.all([
    prisma.supplyOffer.findMany({
      select: {
        brand: true,
        model: true,
        nicLabel: true,
        tradeLocations: true,
        paymentMethods: true,
      },
      take: 500,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.customerLead.findMany({
      select: {
        brand: true,
        model: true,
        nicLabel: true,
        tradeLocations: true,
        paymentMethods: true,
      },
      take: 500,
      orderBy: { updatedAt: "desc" },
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
  const tradeLocations = flattenStringArrays([
    ...supplies.map((s) => s.tradeLocations),
    ...customers.map((c) => c.tradeLocations),
  ]);
  const paymentMethods = flattenStringArrays([
    ...supplies.map((s) => s.paymentMethods),
    ...customers.map((c) => c.paymentMethods),
  ]);

  return mergeFieldLexicon(emptyFieldLexicon(), {
    brands: brands.filter(Boolean) as string[],
    models: models.filter(Boolean) as string[],
    nicLabels: nicLabels.filter(Boolean) as string[],
    tradeLocations,
    paymentMethods,
  });
}
