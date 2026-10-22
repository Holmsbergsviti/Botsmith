ALTER TABLE "Bot" ADD COLUMN "pendingUsername" TEXT;
ALTER TABLE "Bot" ADD COLUMN "pendingUntil" TIMESTAMP(3);
ALTER TABLE "Bot" ADD COLUMN "pendingFresh" BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX "Bot_pendingUsername_idx" ON "Bot"("pendingUsername");
