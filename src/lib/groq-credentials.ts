import { prisma } from "./prisma";
import { decryptSecret } from "./secrets";

export function resolveGroqApiKey(userApiKey?: string | null): string | null {
  const key = userApiKey?.trim() || process.env.GROQ_API_KEY?.trim();
  return key || null;
}

export async function getUserGroqApiKey(userId: string): Promise<string | null> {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { groqApiKeyEncrypted: true },
  });

  if (settings?.groqApiKeyEncrypted) {
    try {
      return decryptSecret(settings.groqApiKeyEncrypted);
    } catch (err) {
      console.error("getUserGroqApiKey decrypt:", err);
      return process.env.GROQ_API_KEY?.trim() || null;
    }
  }

  return process.env.GROQ_API_KEY?.trim() || null;
}

export function isGroqKeyConfigured(apiKey?: string | null): boolean {
  return Boolean(resolveGroqApiKey(apiKey));
}
