-- AlterTable
ALTER TABLE "Bot" ADD COLUMN     "telegramBotId" TEXT;

-- CreateTable
CREATE TABLE "BotMember" (
    "id" TEXT NOT NULL,
    "botId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BotMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BotMember_userId_idx" ON "BotMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BotMember_botId_userId_key" ON "BotMember"("botId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Bot_telegramBotId_key" ON "Bot"("telegramBotId");

-- AddForeignKey
ALTER TABLE "BotMember" ADD CONSTRAINT "BotMember_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BotMember" ADD CONSTRAINT "BotMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

