-- CreateTable
CREATE TABLE "FlowVersion" (
    "id" TEXT NOT NULL,
    "botId" TEXT NOT NULL,
    "flow" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FlowVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FlowVersion_botId_createdAt_idx" ON "FlowVersion"("botId", "createdAt");

-- AddForeignKey
ALTER TABLE "FlowVersion" ADD CONSTRAINT "FlowVersion_botId_fkey" FOREIGN KEY ("botId") REFERENCES "Bot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- What is live now becomes the first version of every published flow
INSERT INTO "FlowVersion" ("id", "botId", "flow", "createdAt")
SELECT gen_random_uuid()::text, "botId", "published", COALESCE("publishedAt", CURRENT_TIMESTAMP)
FROM "Flow" WHERE "published" IS NOT NULL;
