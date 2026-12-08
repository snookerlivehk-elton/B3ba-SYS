-- Canonicalize brand／model／nicLabel empty／legacy wildcards → 「無指定」
-- Recompute isIncomplete to amount／paymentMethods／tradeLocations only
-- (clears stale badges from older soft-field checklists)

UPDATE "SupplyOffer"
SET "brand" = '無指定'
WHERE "brand" IS NULL
   OR btrim("brand") = ''
   OR btrim("brand") IN ('ANY', 'any', 'Any', '任意', '*', '无指定', '無指定');

UPDATE "SupplyOffer"
SET "model" = '無指定'
WHERE "model" IS NULL
   OR btrim("model") = ''
   OR btrim("model") IN ('ANY', 'any', 'Any', '任意', '*', '无指定', '無指定');

UPDATE "SupplyOffer"
SET "nicLabel" = '無指定'
WHERE "nicLabel" IS NULL
   OR btrim("nicLabel") = ''
   OR btrim("nicLabel") IN ('ANY', 'any', 'Any', '任意', '*', '无指定', '無指定');

UPDATE "CustomerLead"
SET "brand" = '無指定'
WHERE "brand" IS NULL
   OR btrim("brand") = ''
   OR btrim("brand") IN ('ANY', 'any', 'Any', '任意', '*', '无指定', '無指定');

UPDATE "CustomerLead"
SET "model" = '無指定'
WHERE "model" IS NULL
   OR btrim("model") = ''
   OR btrim("model") IN ('ANY', 'any', 'Any', '任意', '*', '无指定', '無指定');

UPDATE "CustomerLead"
SET "nicLabel" = '無指定'
WHERE "nicLabel" IS NULL
   OR btrim("nicLabel") = ''
   OR btrim("nicLabel") IN ('ANY', 'any', 'Any', '任意', '*', '无指定', '無指定');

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
