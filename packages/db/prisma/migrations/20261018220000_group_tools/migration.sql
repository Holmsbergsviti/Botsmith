-- AlterEnum
ALTER TYPE "JobKind" ADD VALUE 'CAPTCHA_TIMEOUT';

-- AlterTable
ALTER TABLE "ScheduledJob" ADD COLUMN     "payload" JSONB;

-- AlterTable
ALTER TABLE "TelegramChat" ADD COLUMN     "settings" JSONB;

-- CreateTable
CREATE TABLE "GroupWarning" (
    "id" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "telegramUserId" TEXT NOT NULL,
    "name" TEXT,
    "count" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupWarning_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GroupWarning_chatId_telegramUserId_key" ON "GroupWarning"("chatId", "telegramUserId");

-- AddForeignKey
ALTER TABLE "GroupWarning" ADD CONSTRAINT "GroupWarning_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "TelegramChat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

