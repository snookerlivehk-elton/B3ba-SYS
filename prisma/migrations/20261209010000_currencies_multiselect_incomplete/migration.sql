-- Currency multi-select: currency String → currencies String[]
-- Soft incompleteness keys: amount / paymentMethods / tradeLocations only

-- SupplyOffer
ALTER TABLE "SupplyOffer" ADD COLUMN IF NOT EXISTS "currencies" TEXT[] NOT NULL DEFAULT ARRAY['CNY']::TEXT[];

UPDATE "SupplyOffer"
SET "currencies" = ARRAY["currency"]
WHERE "currency" IS NOT NULL
  AND btrim("currency") <> ''
  AND (cardinality("currencies") = 0 OR "currencies" = ARRAY['CNY']::TEXT[]);

-- Prefer explicit non-default currency when currencies still default
UPDATE "SupplyOffer"
SET "currencies" = ARRAY["currency"]
WHERE "currency" IS NOT NULL
  AND btrim("currency") <> ''
  AND "currency" <> 'CNY';

ALTER TABLE "SupplyOffer" DROP COLUMN IF EXISTS "currency";

-- CustomerLead
ALTER TABLE "CustomerLead" ADD COLUMN IF NOT EXISTS "currencies" TEXT[] NOT NULL DEFAULT ARRAY['CNY']::TEXT[];

UPDATE "CustomerLead"
SET "currencies" = ARRAY["currency"]
WHERE "currency" IS NOT NULL
  AND btrim("currency") <> ''
  AND (cardinality("currencies") = 0 OR "currencies" = ARRAY['CNY']::TEXT[]);

UPDATE "CustomerLead"
SET "currencies" = ARRAY["currency"]
WHERE "currency" IS NOT NULL
  AND btrim("currency") <> ''
  AND "currency" <> 'CNY';

ALTER TABLE "CustomerLead" DROP COLUMN IF EXISTS "currency";

-- Rewrite soft missingFields to the three incompleteness keys
UPDATE "SupplyOffer"
SET "missingFields" = ARRAY(
  SELECT DISTINCT x FROM unnest(
    ARRAY_REMOVE(
      ARRAY[
        CASE WHEN cardinality("paymentMethods") = 0 THEN 'paymentMethods' END,
        CASE WHEN cardinality("tradeLocations") = 0 THEN 'tradeLocations' END,
        CASE
          WHEN "costMin" IS NULL AND "costMax" IS NULL
           AND "quoteMin" IS NULL AND "quoteMax" IS NULL
          THEN 'amount'
        END
      ]::text[],
      NULL
    )
  ) AS x
);

UPDATE "SupplyOffer"
SET "isIncomplete" = (cardinality("missingFields") > 0);

UPDATE "CustomerLead"
SET "missingFields" = ARRAY(
  SELECT DISTINCT x FROM unnest(
    ARRAY_REMOVE(
      ARRAY[
        CASE WHEN cardinality("paymentMethods") = 0 THEN 'paymentMethods' END,
        CASE WHEN cardinality("tradeLocations") = 0 THEN 'tradeLocations' END,
        CASE WHEN "targetPrice" IS NULL OR "targetPrice" <= 0 THEN 'amount' END
      ]::text[],
      NULL
    )
  ) AS x
);

UPDATE "CustomerLead"
SET "isIncomplete" = (cardinality("missingFields") > 0);
