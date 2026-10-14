-- CreateTable
CREATE TABLE "MiniAppPage" (
    "id" TEXT NOT NULL,
    "botId" TEXT NOT NULL,
    "draft" JSONB NOT NULL,
    "published" JSONB,
    "publishedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MiniAppPage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MiniAppPage_botId_key" ON "MiniAppPage"("botId");

-- AddForeignKey
ALTER TABLE "MiniAppPage" ADD CONSTRAINT "MiniAppPage_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

