-- CreateEnum
CREATE TYPE "PackageTag" AS ENUM ('SPOT', 'FORWARD');

-- AlterTable SupplyOffer
ALTER TABLE "SupplyOffer" ADD COLUMN "packageTag" "PackageTag",
ADD COLUMN "tradeLocations" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "paymentMethods" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'CNY',
ADD COLUMN "cost" DOUBLE PRECISION,
ADD COLUMN "quote" DOUBLE PRECISION,
ADD COLUMN "offlineCollect" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "moq" DOUBLE PRECISION;

-- AlterTable CustomerLead
ALTER TABLE "CustomerLead" ADD COLUMN "packageTag" "PackageTag",
ADD COLUMN "tradeLocations" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "brand" TEXT,
ADD COLUMN "model" TEXT,
ADD COLUMN "nicLabel" TEXT,
ADD COLUMN "paymentMethods" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Backfill SupplyOffer.packageTag from spotOrForward
UPDATE "SupplyOffer" s
SET "packageTag" = CASE
  WHEN lower(coalesce(s."spotOrForward", '')) LIKE '%forward%'
    OR s."spotOrForward" LIKE '%期货%'
    OR s."spotOrForward" LIKE '%期貨%' THEN 'FORWARD'::"PackageTag"
  WHEN lower(coalesce(s."spotOrForward", '')) LIKE '%spot%'
    OR s."spotOrForward" LIKE '%现货%'
    OR s."spotOrForward" LIKE '%現貨%' THEN 'SPOT'::"PackageTag"
  ELSE NULL
END
WHERE s."packageTag" IS NULL;

-- Backfill from package label, else default SPOT for existing rows
UPDATE "SupplyOffer" s
SET "packageTag" = CASE
  WHEN EXISTS (
    SELECT 1 FROM "SupplyPricePackage" p
    WHERE p."supplyOfferId" = s.id
      AND (
        p.label LIKE '%期货%' OR p.label LIKE '%期貨%'
        OR lower(coalesce(p.label, '')) LIKE '%forward%'
      )
  ) THEN 'FORWARD'::"PackageTag"
  WHEN EXISTS (
    SELECT 1 FROM "SupplyPricePackage" p
    WHERE p."supplyOfferId" = s.id
      AND (
        p.label LIKE '%现货%' OR p.label LIKE '%現貨%'
        OR lower(coalesce(p.label, '')) LIKE '%spot%'
      )
  ) THEN 'SPOT'::"PackageTag"
  ELSE 'SPOT'::"PackageTag"
END
WHERE s."packageTag" IS NULL;

-- Backfill tradeLocations from origin/delivery
UPDATE "SupplyOffer" s
SET "tradeLocations" = sub.locs
FROM (
  SELECT s2.id,
    COALESCE((
      SELECT array_agg(DISTINCT loc)
      FROM (
        SELECT NULLIF(BTRIM(x), '') AS loc
        FROM unnest(ARRAY[
          s2."originCity", s2."originRegion", s2."deliveryCity", s2."deliveryRegion"
        ]) AS x
      ) t
      WHERE loc IS NOT NULL
    ), ARRAY[]::TEXT[]) AS locs
  FROM "SupplyOffer" s2
) sub
WHERE s.id = sub.id
  AND cardinality(s."tradeLocations") = 0
  AND cardinality(sub.locs) > 0;

-- Backfill moq / quote / currency / paymentMethods from primary package
UPDATE "SupplyOffer" s
SET
  "moq" = COALESCE(s."moq", p.moq),
  "quote" = COALESCE(s."quote", p."unitPriceQuote", p."unitPriceAmount"),
  "currency" = COALESCE(NULLIF(BTRIM(s."currency"), ''), NULLIF(BTRIM(p.currency), ''), 'CNY'),
  "paymentMethods" = CASE
    WHEN cardinality(s."paymentMethods") > 0 THEN s."paymentMethods"
    WHEN NULLIF(BTRIM(COALESCE(p."paymentMethod", '')), '') IS NOT NULL
      THEN ARRAY[BTRIM(p."paymentMethod")]
    ELSE s."paymentMethods"
  END
FROM (
  SELECT DISTINCT ON ("supplyOfferId")
    "supplyOfferId", moq, "unitPriceQuote", "unitPriceAmount", currency, "paymentMethod"
  FROM "SupplyPricePackage"
  ORDER BY "supplyOfferId", "sortOrder" ASC, "createdAt" ASC
) p
WHERE p."supplyOfferId" = s.id;

-- Default customer packageTag for existing rows
UPDATE "CustomerLead"
SET "packageTag" = 'SPOT'::"PackageTag"
WHERE "packageTag" IS NULL;

CREATE INDEX "SupplyOffer_packageTag_idx" ON "SupplyOffer"("packageTag");
CREATE INDEX "CustomerLead_packageTag_idx" ON "CustomerLead"("packageTag");
