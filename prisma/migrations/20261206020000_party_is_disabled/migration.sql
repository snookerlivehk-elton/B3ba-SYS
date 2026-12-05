-- Soft-disable flag for Party contacts (default not disabled).
ALTER TABLE "Party" ADD COLUMN "isDisabled" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "Party_isDisabled_idx" ON "Party"("isDisabled");
