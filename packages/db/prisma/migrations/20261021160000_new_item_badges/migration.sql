-- CreateTable
CREATE TABLE "BotSeen" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "botId" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BotSeen_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BotSeen_userId_botId_area_key" ON "BotSeen"("userId", "botId", "area");

-- AddForeignKey
ALTER TABLE "BotSeen" ADD CONSTRAINT "BotSeen_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

