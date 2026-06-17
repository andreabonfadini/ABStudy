import type { PageText } from "./pdf-extract";
import {
  type LessonSegment,
  LESSON_SYSTEM_PROMPT,
  formatPagesForPrompt,
  parseLessonsJson,
  mergeAdjacentSegments,
} from "./lesson-types";

export type { LessonSegment } from "./lesson-types";
export { parseLessonsJson } from "./lesson-types";

export type OllamaModelInfo = {
  name: string;
  size: number;
  modifiedAt?: string;
};

const DEFAULT_BASE_URL = "http://localhost:11434";
const DEFAULT_MODEL = "llama3.2";

export function getOllamaBaseUrl() {
  return process.env.OLLAMA_BASE_URL ?? DEFAULT_BASE_URL;
}

export function getDefaultOllamaModel() {
  return process.env.OLLAMA_MODEL ?? DEFAULT_MODEL;
}

export function getOllamaConfig(modelOverride?: string) {
  return {
    baseUrl: getOllamaBaseUrl(),
    model: modelOverride ?? getDefaultOllamaModel(),
  };
}

export async function isOllamaAvailable(): Promise<boolean> {
  const baseUrl = getOllamaBaseUrl();
  try {
    const res = await fetch(`${baseUrl}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function listOllamaModels(): Promise<OllamaModelInfo[]> {
  const baseUrl = getOllamaBaseUrl();
  const res = await fetch(`${baseUrl}/api/tags`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error("Impossibile elencare i modelli Ollama");

  const data = (await res.json()) as {
    models?: Array<{
      name: string;
      size: number;
      modified_at?: string;
    }>;
  };

  return (data.models ?? []).map((m) => ({
    name: m.name,
    size: m.size,
    modifiedAt: m.modified_at,
  }));
}

export async function pullOllamaModel(
  name: string,
  onProgress?: (status: string) => void
): Promise<void> {
  const baseUrl = getOllamaBaseUrl();
  const res = await fetch(`${baseUrl}/api/pull`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, stream: true }),
    signal: AbortSignal.timeout(900_000),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Download fallito: ${body.slice(0, 200)}`);
  }

  if (!res.body) {
    await res.json().catch(() => null);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const chunk = JSON.parse(line) as {
          status?: string;
          error?: string;
        };
        if (chunk.error) throw new Error(chunk.error);
        if (chunk.status) onProgress?.(chunk.status);
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function ollamaChat(
  messages: ChatMessage[],
  options?: { format?: "json"; model?: string }
): Promise<string> {
  const { baseUrl, model } = getOllamaConfig(options?.model);

  const res = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages,
      stream: false,
      format: options?.format,
      options: { temperature: 0.2 },
    }),
    signal: AbortSignal.timeout(300_000),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Ollama errore ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = (await res.json()) as { message?: { content?: string } };
  const content = data.message?.content?.trim();
  if (!content) throw new Error("Risposta Ollama vuota");
  return content;
}

async function callOllama(
  pages: PageText[],
  totalPages: number,
  model?: string
): Promise<LessonSegment[]> {
  const startPage = pages[0]?.page ?? 1;
  const endPage = pages[pages.length - 1]?.page ?? totalPages;

  const raw = await ollamaChat(
    [
      { role: "system", content: LESSON_SYSTEM_PROMPT },
      {
        role: "user",
        content: `Analizza queste slide (pagine ${startPage}-${endPage} su ${totalPages} totali).
Restituisci JSON con chiave "lessons".

${formatPagesForPrompt(pages)}`,
      },
    ],
    { format: "json", model }
  );

  return parseLessonsJson(raw);
}

export async function extractLessonsWithOllama(
  pages: PageText[],
  totalPages: number,
  model?: string
): Promise<LessonSegment[]> {
  const BATCH_SIZE = 30;

  if (pages.length <= BATCH_SIZE) {
    return callOllama(pages, totalPages, model);
  }

  const allSegments: LessonSegment[] = [];
  for (let i = 0; i < pages.length; i += BATCH_SIZE) {
    const batch = pages.slice(i, i + BATCH_SIZE);
    const segments = await callOllama(batch, totalPages, model);
    allSegments.push(...segments);
  }

  return mergeAdjacentSegments(allSegments, totalPages);
}

export function modelMatches(installedName: string, target: string): boolean {
  return (
    installedName === target ||
    installedName.startsWith(`${target}:`) ||
    installedName.split(":")[0] === target.split(":")[0]
  );
}
