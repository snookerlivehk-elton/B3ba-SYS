-- isIncomplete: drop amount — only paymentMethods／tradeLocations (Snooker 2026-12-09)

UPDATE "SupplyOffer"
SET "missingFields" = ARRAY(
  SELECT DISTINCT x FROM unnest(
    ARRAY_REMOVE(
      ARRAY[
        CASE WHEN cardinality("paymentMethods") = 0 THEN 'paymentMethods' END,
        CASE WHEN cardinality("tradeLocations") = 0 THEN 'tradeLocations' END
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
        CASE WHEN cardinality("tradeLocations") = 0 THEN 'tradeLocations' END
      ]::text[],
      NULL
    )
  ) AS x
);

UPDATE "CustomerLead"
SET "isIncomplete" = (cardinality("missingFields") > 0);
