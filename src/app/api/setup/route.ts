import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, unauthorized } from "@/lib/session";
import {
  getUserAiSettings,
  isAiProviderReady,
  needsOnboarding,
} from "@/lib/services-health";
import { prisma } from "@/lib/prisma";
import { encryptSecret, groqKeyHint } from "@/lib/secrets";
import { checkGroq } from "@/lib/groq";
import { GROQ_MODELS } from "@/lib/groq-models";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();

  const aiSettings = await getUserAiSettings(user.id);
  const ready = await isAiProviderReady(aiSettings);
  const onboardingRequired = await needsOnboarding(user.id);

  return NextResponse.json({
    onboardingRequired,
    aiProvider: aiSettings.aiProvider,
    groqConfigured: Boolean(aiSettings.groqApiKey),
    groqApiKeyHint: aiSettings.groqApiKeyHint,
    groqModel: aiSettings.groqModel,
    groqModels: GROQ_MODELS,
    providerReady: ready,
  });
}

const postSchema = z.object({
  groqApiKey: z.string().min(10).max(200).optional(),
  groqModel: z.string().min(1).max(100).optional(),
  aiProvider: z.enum(["groq", "ollama"]).optional(),
  skip: z.boolean().optional(),
});

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = postSchema.parse(await request.json());

  if (body.skip) {
    await prisma.userSettings.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        onboardingCompletedAt: new Date(),
      },
      update: { onboardingCompletedAt: new Date() },
    });
    return NextResponse.json({ ok: true, skipped: true });
  }

  const update: {
    aiProvider?: "groq" | "ollama";
    groqModel?: string;
    groqApiKeyEncrypted?: string;
    groqApiKeyHint?: string;
    onboardingCompletedAt: Date;
  } = { onboardingCompletedAt: new Date() };

  if (body.aiProvider) update.aiProvider = body.aiProvider;
  if (body.groqModel) update.groqModel = body.groqModel;

  if (body.groqApiKey) {
    const trimmed = body.groqApiKey.trim();
    const groqStatus = await checkGroq(trimmed);
    if (groqStatus.status !== "online") {
      return NextResponse.json(
        { error: groqStatus.message },
        { status: 400 }
      );
    }
    update.groqApiKeyEncrypted = encryptSecret(trimmed);
    update.groqApiKeyHint = groqKeyHint(trimmed);
    update.aiProvider = "groq";
  }

  await prisma.userSettings.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...update },
    update,
  });

  return NextResponse.json({ ok: true });
}
