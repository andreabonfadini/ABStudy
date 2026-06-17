import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, unauthorized } from "@/lib/session";
import {
  ensureUserSettings,
  getAllServicesStatus,
  getUserAiSettings,
} from "@/lib/services-health";
import { encryptSecret, groqKeyHint } from "@/lib/secrets";
import { isGroqKeyConfigured } from "@/lib/groq-credentials";
import { listOllamaModels, getOllamaBaseUrl, modelMatches } from "@/lib/ollama";
import { RECOMMENDED_MODELS, formatBytes } from "@/lib/ollama-models";
import { GROQ_MODELS } from "@/lib/groq-models";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();

  try {
    const aiSettings = await getUserAiSettings(user.id);
    const [settings, services, installed] = await Promise.all([
      ensureUserSettings(user.id),
      getAllServicesStatus(aiSettings.groqApiKey),
      listOllamaModels().catch(() => []),
    ]);

    const aiProvider = settings.aiProvider;
    const selectedModel =
      aiProvider === "groq" ? settings.groqModel : settings.ollamaModel;

    const groqConfigured = isGroqKeyConfigured(aiSettings.groqApiKey);

    const selectedModelReady =
      aiProvider === "groq"
        ? groqConfigured
        : installed.some((m) => modelMatches(m.name, settings.ollamaModel));

    const recommended = RECOMMENDED_MODELS.map((m) => {
      const match = installed.find((i) => modelMatches(i.name, m.id));
      return {
        ...m,
        installed: !!match,
        installedName: match?.name ?? null,
        installedSize: match ? formatBytes(match.size) : null,
      };
    });

    return NextResponse.json({
      aiProvider,
      ollamaBaseUrl: getOllamaBaseUrl(),
      ollamaModel: settings.ollamaModel,
      groqModel: settings.groqModel,
      selectedModel,
      selectedModelReady,
      groqConfigured,
      groqApiKeyHint: settings.groqApiKeyHint,
      hasUserGroqKey: Boolean(settings.groqApiKeyEncrypted),
      onboardingCompleted: Boolean(settings.onboardingCompletedAt),
      groqModels: GROQ_MODELS,
      services,
      installed: installed.map((m) => ({
        name: m.name,
        size: formatBytes(m.size),
        modifiedAt: m.modifiedAt,
        selected: modelMatches(m.name, settings.ollamaModel),
      })),
      recommended,
    });
  } catch (err) {
    console.error("GET /api/settings:", err);
    const message = err instanceof Error ? err.message : "Errore server";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const patchSchema = z.object({
  aiProvider: z.enum(["ollama", "groq"]).optional(),
  ollamaModel: z.string().min(1).max(100).optional(),
  groqModel: z.string().min(1).max(100).optional(),
  groqApiKey: z.string().min(10).max(200).optional(),
  clearGroqApiKey: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = patchSchema.parse(await request.json());

  const updateData: {
    aiProvider?: "ollama" | "groq";
    ollamaModel?: string;
    groqModel?: string;
    groqApiKeyEncrypted?: string | null;
    groqApiKeyHint?: string | null;
  } = {};

  if (body.aiProvider !== undefined) updateData.aiProvider = body.aiProvider;
  if (body.ollamaModel !== undefined) updateData.ollamaModel = body.ollamaModel;
  if (body.groqModel !== undefined) updateData.groqModel = body.groqModel;

  if (body.clearGroqApiKey) {
    updateData.groqApiKeyEncrypted = null;
    updateData.groqApiKeyHint = null;
  } else if (body.groqApiKey) {
    const trimmed = body.groqApiKey.trim();
    updateData.groqApiKeyEncrypted = encryptSecret(trimmed);
    updateData.groqApiKeyHint = groqKeyHint(trimmed);
  }

  const settings = await prisma.userSettings.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      aiProvider: body.aiProvider ?? "groq",
      ollamaModel: body.ollamaModel ?? "llama3.2",
      groqModel: body.groqModel ?? "llama-3.3-70b-versatile",
      ...updateData,
    },
    update: updateData,
  });

  return NextResponse.json({
    aiProvider: settings.aiProvider,
    ollamaModel: settings.ollamaModel,
    groqModel: settings.groqModel,
    groqApiKeyHint: settings.groqApiKeyHint,
    hasUserGroqKey: Boolean(settings.groqApiKeyEncrypted),
  });
}
