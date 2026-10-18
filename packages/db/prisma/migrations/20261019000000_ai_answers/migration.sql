-- AlterTable
ALTER TABLE "Bot" ADD COLUMN     "aiApiKey" TEXT,
ADD COLUMN     "aiEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "aiInstructions" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "ai" BOOLEAN NOT NULL DEFAULT false;

