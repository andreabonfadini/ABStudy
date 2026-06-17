-- AlterTable
ALTER TABLE "UserSettings" ADD COLUMN     "groqApiKeyEncrypted" TEXT,
ADD COLUMN     "groqApiKeyHint" TEXT,
ADD COLUMN     "onboardingCompletedAt" TIMESTAMP(3);
