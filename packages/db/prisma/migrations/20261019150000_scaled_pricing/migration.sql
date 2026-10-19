-- Two plans: a small Free plan and pay-as-you-grow. Every paid plan becomes Grow.
ALTER TABLE "User" ALTER COLUMN "plan" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "plan" TYPE TEXT;
DROP TYPE "Plan";
CREATE TYPE "Plan" AS ENUM ('FREE', 'GROW');
UPDATE "User" SET "plan" = CASE WHEN "plan" = 'FREE' THEN 'FREE' ELSE 'GROW' END;
ALTER TABLE "User" ALTER COLUMN "plan" TYPE "Plan" USING "plan"::"Plan";
ALTER TABLE "User" ALTER COLUMN "plan" SET DEFAULT 'FREE';
-- Warnings were about the old limits
UPDATE "User" SET "usageWarning" = NULL;
