-- CreateTable
CREATE TABLE "BlockStat" (
    "botId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "visits" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BlockStat_pkey" PRIMARY KEY ("botId","nodeId","day")
);

-- AddForeignKey
ALTER TABLE "BlockStat" ADD CONSTRAINT "BlockStat_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

