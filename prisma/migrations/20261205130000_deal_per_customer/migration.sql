-- Split multi-customer Deals into one Deal line per customer.
-- Keep the earliest participant on the original Deal; spawn new Deals for the rest
-- and copy update-log history onto each new line.

CREATE TEMP TABLE "_deal_split_map" (
  "oldDealId" TEXT NOT NULL,
  "customerLeadId" TEXT NOT NULL,
  "newDealId" TEXT NOT NULL,
  "participantId" TEXT NOT NULL,
  "keepOriginal" BOOLEAN NOT NULL
);

WITH ranked AS (
  SELECT
    dp."id" AS "participantId",
    dp."dealId" AS "oldDealId",
    dp."customerLeadId",
    ROW_NUMBER() OVER (
      PARTITION BY dp."dealId"
      ORDER BY dp."createdAt" ASC, dp."id" ASC
    ) AS rn
  FROM "DealParticipant" dp
),
multi AS (
  SELECT "dealId"
  FROM "DealParticipant"
  GROUP BY "dealId"
  HAVING COUNT(*) > 1
)
INSERT INTO "_deal_split_map" ("oldDealId", "customerLeadId", "newDealId", "participantId", "keepOriginal")
SELECT
  r."oldDealId",
  r."customerLeadId",
  CASE WHEN r.rn = 1 THEN r."oldDealId" ELSE gen_random_uuid()::text END,
  r."participantId",
  r.rn = 1
FROM ranked r
INNER JOIN multi m ON m."dealId" = r."oldDealId";

INSERT INTO "Deal" (
  "id",
  "supplyOfferId",
  "status",
  "createdByUserId",
  "lastTimelineAt",
  "createdAt",
  "updatedAt"
)
SELECT
  m."newDealId",
  d."supplyOfferId",
  d."status",
  d."createdByUserId",
  d."lastTimelineAt",
  d."createdAt",
  d."updatedAt"
FROM "_deal_split_map" m
INNER JOIN "Deal" d ON d."id" = m."oldDealId"
WHERE m."keepOriginal" = false;

UPDATE "DealParticipant" dp
SET "dealId" = m."newDealId"
FROM "_deal_split_map" m
WHERE dp."id" = m."participantId"
  AND m."keepOriginal" = false;

INSERT INTO "DealUpdateLog" (
  "id",
  "dealId",
  "eventType",
  "title",
  "body",
  "titleTag",
  "diff",
  "syncedToLinked",
  "actorUserId",
  "createdAt"
)
SELECT
  gen_random_uuid()::text,
  m."newDealId",
  l."eventType",
  l."title",
  l."body",
  l."titleTag",
  l."diff",
  l."syncedToLinked",
  l."actorUserId",
  l."createdAt"
FROM "_deal_split_map" m
INNER JOIN "DealUpdateLog" l ON l."dealId" = m."oldDealId"
WHERE m."keepOriginal" = false;

DROP TABLE "_deal_split_map";

-- Enforce one participant per Deal going forward
DROP INDEX IF EXISTS "DealParticipant_dealId_customerLeadId_key";
DROP INDEX IF EXISTS "DealParticipant_dealId_idx";
CREATE UNIQUE INDEX "DealParticipant_dealId_key" ON "DealParticipant"("dealId");
