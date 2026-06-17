import type { PageText } from "./pdf-extract";
import { renderPagesToJpegBase64 } from "./pdf-render";
import {
  type LessonSegment,
  LESSON_SYSTEM_PROMPT,
  formatPagesForPrompt,
  parseLessonsJson,
  mergeAdjacentSegments,
} from "./lesson-types";
import { DEFAULT_GROQ_MODEL } from "./groq-models";
import {
  buildVisionUserMessage,
  getGroqVisionModel,
  GROQ_VISION_MAX_IMAGES,
  type GroqImageInput,
  type GroqMessage,
} from "./groq-vision";
import { isGroqKeyConfigured, resolveGroqApiKey } from "./groq-credentials";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export function isGroqConfigured(apiKey?: string | null) {
  return isGroqKeyConfigured(apiKey);
}

export async function isGroqAvailable(apiKey?: string | null): Promise<boolean> {
  const key = resolveGroqApiKey(apiKey);
  if (!key) return false;
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function getDefaultGroqModel() {
  return process.env.GROQ_MODEL ?? DEFAULT_GROQ_MODEL;
}

async function groqChat(
  messages: GroqMessage[],
  model: string,
  options?: { json?: boolean; vision?: boolean; apiKey?: string | null }
): Promise<string> {
  const apiKey = resolveGroqApiKey(options?.apiKey);
  if (!apiKey) throw new Error("Chiave Groq non configurata");

  const useJson = options?.json !== false;

  const res = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      ...(useJson && {
        response_format: { type: "json_object" },
      }),
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Groq errore ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("Risposta Groq vuota");
  return content;
}

async function loadPageImages(
  filePath: string,
  pages: PageText[]
): Promise<GroqImageInput[]> {
  const pageNumbers = pages.map((p) => p.page);
  const imageMap = await renderPagesToJpegBase64(filePath, pageNumbers);
  return [...imageMap.entries()].map(([page, base64]) => ({ page, base64 }));
}

async function callGroq(
  pages: PageText[],
  totalPages: number,
  textModel: string,
  filePath: string | undefined,
  apiKey: string | null
): Promise<LessonSegment[]> {
  const startPage = pages[0]?.page ?? 1;
  const endPage = pages[pages.length - 1]?.page ?? totalPages;

  const images = filePath ? await loadPageImages(filePath, pages) : [];
  const hasImages = images.length > 0;
  const model = hasImages ? getGroqVisionModel() : textModel;

  const userText = `Analizza queste slide (pagine ${startPage}-${endPage} su ${totalPages} totali).
Restituisci JSON con chiave "lessons".

${formatPagesForPrompt(pages, { hasImages })}`;

  const raw = hasImages
    ? await groqChat(
        [buildVisionUserMessage(LESSON_SYSTEM_PROMPT, userText, images)],
        model,
        { vision: true, apiKey }
      )
    : await groqChat(
        [
          { role: "system", content: LESSON_SYSTEM_PROMPT },
          { role: "user", content: userText },
        ],
        model,
        { apiKey }
      );

  return parseLessonsJson(raw);
}

export async function extractLessonsWithGroq(
  pages: PageText[],
  totalPages: number,
  model?: string,
  filePath?: string,
  apiKey?: string | null
): Promise<LessonSegment[]> {
  const textModel = model ?? getDefaultGroqModel();
  const batchSize = filePath ? GROQ_VISION_MAX_IMAGES : 30;
  const key = resolveGroqApiKey(apiKey);
  if (!key) throw new Error("Chiave Groq non configurata");

  if (pages.length <= batchSize) {
    return callGroq(pages, totalPages, textModel, filePath, key);
  }

  const allSegments: LessonSegment[] = [];
  for (let i = 0; i < pages.length; i += batchSize) {
    const batch = pages.slice(i, i + batchSize);
    const segments = await callGroq(batch, totalPages, textModel, filePath, key);
    allSegments.push(...segments);
  }

  return mergeAdjacentSegments(allSegments, totalPages);
}

const SLIDE_EXPLAIN_PROMPT = `Sei un tutor universitario che aiuta a studiare slide di corsi.
Spiega il contenuto della slide in italiano, in modo chiaro e didattico.
- Integra SEMPRE testo estratto e contenuto visivo (grafici, diagrammi, tabelle, formule, immagini)
- Parti dai concetti chiave presenti nella slide
- Descrivi brevemente elementi visivi rilevanti e collegali al testo
- Collega le idee in modo logico, come in una mini-lezione
- Usa paragrafi brevi; elenchi puntati solo se servono davvero
- Se il testo estratto è scarso, basati sull'immagine e sul contesto della lezione
- Non inventare formule o dati non presenti nella slide; se mancano dettagli, dillo esplicitamente
- Lunghezza: circa 150-300 parole`;

const SLIDE_QUESTIONS_PROMPT = `Sei un professore universitario che prepara studenti a un esame orale o scritto.
Per ogni slide, il metodo di studio consiglia: "What can be asked in this slide?"
Il tuo compito è proporre domande d'esame realistiche basate sul contenuto della slide.

Regole:
- Scrivi in italiano
- Integra testo estratto e contenuto visivo (grafici, diagrammi, tabelle, immagini)
- Proponi 4-6 domande, numerate
- Varia il tipo: definizioni, confronti, applicazioni, "perché/come", casi limite se pertinenti
- Ogni domanda deve essere specifica rispetto al contenuto della slide, non generica
- Se il testo è scarso, formula domande plausibili sul materiale visivo
- Non inventare teoremi o dati assenti nella slide
- Dopo le domande, aggiungi una riga "Suggerimento:" con un consiglio breve su come rispondere`;

type SlideGroqInput = {
  pageText: string;
  page: number;
  totalPages: number;
  pageImageBase64?: string | null;
  lessonTitle?: string;
  lessonSummary?: string;
  pdfTitle?: string;
  model?: string;
  apiKey?: string | null;
};

function buildSlideUserPrompt(params: SlideGroqInput, task: string): string {
  const contextParts = [
    params.pdfTitle && `Documento: ${params.pdfTitle}`,
    `Pagina ${params.page} di ${params.totalPages}`,
    params.lessonTitle && `Lezione: ${params.lessonTitle}`,
    params.lessonSummary && `Contesto lezione: ${params.lessonSummary}`,
    params.pageImageBase64 &&
      "È allegata l'immagine della slide: integra testo e contenuto visivo.",
  ].filter(Boolean);

  return `${contextParts.join("\n")}

Testo estratto dalla slide:
${params.pageText.trim() || "(nessun testo estraibile — usa l'immagine allegata)"}

${task}`;
}

async function callSlideGroq(
  systemPrompt: string,
  params: SlideGroqInput,
  task: string
): Promise<string> {
  const textModel = params.model ?? getDefaultGroqModel();
  const hasImage = Boolean(params.pageImageBase64);
  const model = hasImage ? getGroqVisionModel() : textModel;
  const userText = buildSlideUserPrompt(params, task);

  if (hasImage && params.pageImageBase64) {
    return groqChat(
      [
        buildVisionUserMessage(systemPrompt, userText, [
          { page: params.page, base64: params.pageImageBase64 },
        ]),
      ],
      model,
      { json: false, vision: true, apiKey: params.apiKey }
    );
  }

  return groqChat(
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: userText },
    ],
    model,
    { json: false, apiKey: params.apiKey }
  );
}

export async function explainSlideWithGroq(
  params: SlideGroqInput
): Promise<string> {
  return callSlideGroq(
    SLIDE_EXPLAIN_PROMPT,
    params,
    "Spiega questa slide allo studente."
  );
}

export async function suggestSlideQuestionsWithGroq(
  params: SlideGroqInput
): Promise<string> {
  return callSlideGroq(
    SLIDE_QUESTIONS_PROMPT,
    params,
    "Quali domande potrebbero essere fatte a esame su questa slide?"
  );
}

export async function checkGroq(apiKey?: string | null): Promise<{
  id: string;
  name: string;
  status: "online" | "offline" | "degraded";
  message: string;
  latencyMs?: number;
}> {
  const key = resolveGroqApiKey(apiKey);
  if (!key) {
    return {
      id: "groq",
      name: "Groq API",
      status: "offline",
      message: "Inserisci la chiave Groq nelle impostazioni",
    };
  }

  const start = Date.now();
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return {
        id: "groq",
        name: "Groq API",
        status: "degraded",
        message: `Chiave API non valida (HTTP ${res.status})`,
      };
    }
    return {
      id: "groq",
      name: "Groq API",
      status: "online",
      message: "API configurata e raggiungibile",
      latencyMs: Date.now() - start,
    };
  } catch {
    return {
      id: "groq",
      name: "Groq API",
      status: "offline",
      message: "Impossibile raggiungere api.groq.com",
    };
  }
}
