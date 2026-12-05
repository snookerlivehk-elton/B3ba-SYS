-- Remap legacy memory examples T3/T4 → 3T/4T (schema column stays nicLabel).
UPDATE "SupplyOffer"
SET "nicLabel" = CASE
  WHEN "nicLabel" ~ '^T([0-9]+)$' THEN regexp_replace("nicLabel", '^T([0-9]+)$', '\1T')
  ELSE "nicLabel"
END
WHERE "nicLabel" ~ '^T[0-9]+$';

UPDATE "CustomerLead"
SET "nicLabel" = CASE
  WHEN "nicLabel" ~ '^T([0-9]+)$' THEN regexp_replace("nicLabel", '^T([0-9]+)$', '\1T')
  ELSE "nicLabel"
END
WHERE "nicLabel" ~ '^T[0-9]+$';
