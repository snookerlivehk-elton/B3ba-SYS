-- Party = contacts only (MVP): role optional/hidden; add remarks
DROP INDEX IF EXISTS "Party_role_name_idx";

ALTER TABLE "Party" ALTER COLUMN "role" DROP NOT NULL;

ALTER TABLE "Party" ADD COLUMN "remarks" TEXT;

CREATE INDEX "Party_name_idx" ON "Party"("name");
