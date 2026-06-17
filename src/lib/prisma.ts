import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

function isPrismaClientCurrent(client: PrismaClient): boolean {
  const models = (
    client as unknown as {
      _runtimeDataModel?: {
        models?: Record<string, { fields?: { name: string }[] }>;
      };
    }
  )._runtimeDataModel?.models;

  const settingsFields =
    models?.UserSettings?.fields?.map((field) => field.name) ?? [];
  const userFields =
    models?.User?.fields?.map((field) => field.name) ?? [];
  const hasLessonCompletion = Boolean(models?.LessonCompletion);
  const hasCourseShare = Boolean(models?.CourseShare);
  const hasGroqKeyField = settingsFields.includes("groqApiKeyEncrypted");

  return (
    settingsFields.includes("aiProvider") &&
    hasLessonCompletion &&
    hasCourseShare &&
    userFields.includes("name") &&
    hasGroqKeyField
  );
}

function getPrismaClient(): PrismaClient {
  const cached = globalForPrisma.prisma;
  if (cached && isPrismaClientCurrent(cached)) return cached;

  const client = createPrismaClient();
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
  }
  return client;
}

export const prisma = getPrismaClient();
