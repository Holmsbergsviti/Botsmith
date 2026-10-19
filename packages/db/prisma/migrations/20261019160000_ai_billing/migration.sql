-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "aiBilled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "aiInputTokens" INTEGER,
ADD COLUMN     "aiOutputTokens" INTEGER;


-- Earlier AI answers can't be told apart; count them as Botsmith's key
UPDATE "Message" SET "aiBilled" = true WHERE "ai";
