import { prisma } from "./prisma";
import { getOllamaConfig, isOllamaAvailable } from "./ollama";
import { checkGroq } from "./groq";
import {
  getUserGroqApiKey,
  isGroqKeyConfigured,
  resolveGroqApiKey,
} from "./groq-credentials";

export type ServiceStatus = {
  id: string;
  name: string;
  status: "online" | "offline" | "degraded";
  message: string;
  latencyMs?: number;
};

export type AiProvider = "ollama" | "groq";

export type UserAiSettings = {
  aiProvider: AiProvider;
  ollamaModel: string;
  groqModel: string;
  groqApiKey: string | null;
  groqApiKeyHint: string | null;
  onboardingCompleted: boolean;
};

export async function checkDatabase(): Promise<ServiceStatus> {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      id: "postgres",
      name: "PostgreSQL",
      status: "online",
      message: "Database connesso",
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    return {
      id: "postgres",
      name: "PostgreSQL",
      status: "offline",
      message: err instanceof Error ? err.message : "Connessione fallita",
    };
  }
}

export async function checkOllama(): Promise<ServiceStatus> {
  const { baseUrl } = getOllamaConfig();
  const start = Date.now();
  try {
    const res = await fetch(`${baseUrl}/api/tags`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return {
        id: "ollama",
        name: "Ollama",
        status: "degraded",
        message: `Risposta HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as { models?: unknown[] };
    const count = data.models?.length ?? 0;
    return {
      id: "ollama",
      name: "Ollama",
      status: "online",
      message:
        count > 0
          ? `${count} modello/i installato/i`
          : "Attivo ma nessun modello scaricato",
      latencyMs: Date.now() - start,
    };
  } catch {
    return {
      id: "ollama",
      name: "Ollama",
      status: "offline",
      message: `Non raggiungibile su ${baseUrl}`,
    };
  }
}

export function checkApp(): ServiceStatus {
  return {
    id: "app",
    name: "ABStudy",
    status: "online",
    message: "Applicazione in esecuzione",
  };
}

export async function getAllServicesStatus(
  groqApiKey?: string | null
): Promise<ServiceStatus[]> {
  const [postgres, ollama, groq] = await Promise.all([
    checkDatabase(),
    checkOllama(),
    checkGroq(groqApiKey),
  ]);
  return [checkApp(), postgres, groq, ollama];
}

export async function ensureUserSettings(userId: string) {
  return prisma.userSettings.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

export async function getUserAiSettings(userId: string): Promise<UserAiSettings> {
  const settings = await ensureUserSettings(userId);
  const groqApiKey = await getUserGroqApiKey(userId);

  return {
    aiProvider: settings.aiProvider as AiProvider,
    ollamaModel:
      settings.ollamaModel || process.env.OLLAMA_MODEL || "llama3.2",
    groqModel:
      settings.groqModel || process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
    groqApiKey,
    groqApiKeyHint: settings.groqApiKeyHint,
    onboardingCompleted: Boolean(settings.onboardingCompletedAt),
  };
}

export async function getUserOllamaModel(userId: string): Promise<string> {
  const settings = await getUserAiSettings(userId);
  return settings.ollamaModel;
}

export async function isAiProviderReady(
  settings: UserAiSettings
): Promise<boolean> {
  if (settings.aiProvider === "groq") {
    return isGroqKeyConfigured(settings.groqApiKey);
  }
  if (!(await isOllamaAvailable())) return false;
  const { listOllamaModels, modelMatches } = await import("./ollama");
  const installed = await listOllamaModels().catch(() => []);
  return installed.some((m) => modelMatches(m.name, settings.ollamaModel));
}

export async function needsOnboarding(userId: string): Promise<boolean> {
  const settings = await getUserAiSettings(userId);
  if (settings.onboardingCompleted) return false;
  return !(await isAiProviderReady(settings));
}

export { resolveGroqApiKey, getUserGroqApiKey };
