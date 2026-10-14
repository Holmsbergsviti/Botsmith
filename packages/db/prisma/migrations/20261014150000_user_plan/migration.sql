-- CreateEnum
CREATE TYPE "Plan" AS ENUM ('GUEST', 'RESIDENT', 'NOBLE');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "plan" "Plan" NOT NULL DEFAULT 'GUEST';

