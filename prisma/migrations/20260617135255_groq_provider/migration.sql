-- CreateEnum
CREATE TYPE "AiProvider" AS ENUM ('ollama', 'groq');

-- AlterTable
ALTER TABLE "UserSettings" ADD COLUMN     "aiProvider" "AiProvider" NOT NULL DEFAULT 'groq',
ADD COLUMN     "groqModel" TEXT NOT NULL DEFAULT 'llama-3.3-70b-versatile';
