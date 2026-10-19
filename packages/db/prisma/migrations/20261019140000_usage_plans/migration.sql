-- Plans are now priced by monthly active people. Existing plans keep their rank.
ALTER TYPE "Plan" RENAME VALUE 'GUEST' TO 'FREE';
ALTER TYPE "Plan" RENAME VALUE 'RESIDENT' TO 'STARTER';
ALTER TYPE "Plan" RENAME VALUE 'NOBLE' TO 'BUSINESS';
ALTER TYPE "Plan" ADD VALUE 'GROWTH' BEFORE 'BUSINESS';
ALTER TABLE "User" ALTER COLUMN "plan" SET DEFAULT 'FREE';
ALTER TABLE "User" ADD COLUMN "usageWarning" TEXT;

-- When each person last used the bot: their latest message, else when they were first seen
ALTER TABLE "BotUser" ADD COLUMN "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "BotUser" u SET "lastSeenAt" = COALESCE(
  (SELECT max(m."createdAt") FROM "Message" m WHERE m."botUserId" = u.id AND m.direction = 'IN'),
  u."firstSeenAt"
);
CREATE INDEX "BotUser_botId_lastSeenAt_idx" ON "BotUser"("botId", "lastSeenAt");
