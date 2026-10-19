-- AlterTable
ALTER TABLE "User" ADD COLUMN     "sellNoticeAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Billing" (
    "userId" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "subscriptionItemId" TEXT,
    "customerId" TEXT,
    "status" TEXT NOT NULL,
    "cardBrand" TEXT,
    "cardLastFour" TEXT,
    "periodStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "renewsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "reportedCents" INTEGER NOT NULL DEFAULT 0,
    "reportedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Billing_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Billing_subscriptionId_key" ON "Billing"("subscriptionId");

-- AddForeignKey
ALTER TABLE "Billing" ADD CONSTRAINT "Billing_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

