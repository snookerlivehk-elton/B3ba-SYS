-- Rename single prices to range mins and add max columns
ALTER TABLE "SupplyOffer" RENAME COLUMN "cost" TO "costMin";
ALTER TABLE "SupplyOffer" ADD COLUMN "costMax" DOUBLE PRECISION;
ALTER TABLE "SupplyOffer" RENAME COLUMN "quote" TO "quoteMin";
ALTER TABLE "SupplyOffer" ADD COLUMN "quoteMax" DOUBLE PRECISION;

-- Soft-missing keys stored as JSON-ish string arrays: cost→costMin, quote→quoteMin
UPDATE "SupplyOffer"
SET "missingFields" = array_replace("missingFields", 'cost', 'costMin')
WHERE 'cost' = ANY ("missingFields");

UPDATE "SupplyOffer"
SET "missingFields" = array_replace("missingFields", 'quote', 'quoteMin')
WHERE 'quote' = ANY ("missingFields");
