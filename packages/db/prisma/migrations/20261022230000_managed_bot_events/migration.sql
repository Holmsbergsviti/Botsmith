CREATE TABLE "ManagedBotEvent" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "botUsername" TEXT,
    "result" TEXT NOT NULL,

    CONSTRAINT "ManagedBotEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ManagedBotEvent_createdAt_idx" ON "ManagedBotEvent"("createdAt");
