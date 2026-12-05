-- Human-friendly immutable record codes (S／D／C + 5 digits)
-- Backfill existing rows by createdAt ASC (oldest → lowest number).

CREATE TABLE "RecordCodeCounter" (
    "id" TEXT NOT NULL,
    "nextValue" INTEGER NOT NULL,
    CONSTRAINT "RecordCodeCounter_pkey" PRIMARY KEY ("id")
);

-- ── Party (C…) ──────────────────────────────────────────────
ALTER TABLE "Party" ADD COLUMN "recordCode" TEXT;

WITH ordered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, id ASC) AS rn
  FROM "Party"
)
UPDATE "Party" AS p
SET "recordCode" = 'C' || LPAD(o.rn::text, 5, '0')
FROM ordered AS o
WHERE p.id = o.id;

ALTER TABLE "Party" ALTER COLUMN "recordCode" SET NOT NULL;
CREATE UNIQUE INDEX "Party_recordCode_key" ON "Party"("recordCode");

INSERT INTO "RecordCodeCounter" ("id", "nextValue")
SELECT 'party', COALESCE(MAX(
  CASE
    WHEN "recordCode" ~ '^C[0-9]+$' THEN CAST(SUBSTRING("recordCode" FROM 2) AS INTEGER)
    ELSE 0
  END
), 0) + 1
FROM "Party";

-- ── CustomerLead (D…) ───────────────────────────────────────
ALTER TABLE "CustomerLead" ADD COLUMN "recordCode" TEXT;

WITH ordered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, id ASC) AS rn
  FROM "CustomerLead"
)
UPDATE "CustomerLead" AS c
SET "recordCode" = 'D' || LPAD(o.rn::text, 5, '0')
FROM ordered AS o
WHERE c.id = o.id;

ALTER TABLE "CustomerLead" ALTER COLUMN "recordCode" SET NOT NULL;
CREATE UNIQUE INDEX "CustomerLead_recordCode_key" ON "CustomerLead"("recordCode");

INSERT INTO "RecordCodeCounter" ("id", "nextValue")
SELECT 'customer', COALESCE(MAX(
  CASE
    WHEN "recordCode" ~ '^D[0-9]+$' THEN CAST(SUBSTRING("recordCode" FROM 2) AS INTEGER)
    ELSE 0
  END
), 0) + 1
FROM "CustomerLead";

-- ── SupplyOffer (S…) ────────────────────────────────────────
ALTER TABLE "SupplyOffer" ADD COLUMN "recordCode" TEXT;

WITH ordered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, id ASC) AS rn
  FROM "SupplyOffer"
)
UPDATE "SupplyOffer" AS s
SET "recordCode" = 'S' || LPAD(o.rn::text, 5, '0')
FROM ordered AS o
WHERE s.id = o.id;

ALTER TABLE "SupplyOffer" ALTER COLUMN "recordCode" SET NOT NULL;
CREATE UNIQUE INDEX "SupplyOffer_recordCode_key" ON "SupplyOffer"("recordCode");

INSERT INTO "RecordCodeCounter" ("id", "nextValue")
SELECT 'supply', COALESCE(MAX(
  CASE
    WHEN "recordCode" ~ '^S[0-9]+$' THEN CAST(SUBSTRING("recordCode" FROM 2) AS INTEGER)
    ELSE 0
  END
), 0) + 1
FROM "SupplyOffer";
