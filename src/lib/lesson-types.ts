import type { PageText } from "./pdf-extract";

export type LessonSegment = {
  title: string;
  summary: string;
  startPage: number;
  endPage: number;
};

export const LESSON_SYSTEM_PROMPT = `Sei un assistente che analizza slide universitarie in PDF.
Per ogni pagina ricevi testo estratto e, quando disponibile, l'immagine della slide.
Integra SEMPRE testo e contenuto visivo (grafici, diagrammi, tabelle, formule, foto).
Identifica le sezioni/lezioni logiche del documento.
Ogni sezione deve avere:
- title: titolo breve e descrittivo
- summary: riassunto di 2-3 frasi in italiano che rifletta anche il materiale visivo
- startPage e endPage: numeri interi che coprono TUTTE le pagine senza sovrapposizioni né buchi

Rispondi SOLO con JSON valido nel formato:
{"lessons":[{"title":"...","summary":"...","startPage":1,"endPage":8}]}`;

export function formatPagesForPrompt(
  pages: PageText[],
  options?: { hasImages?: boolean }
): string {
  const imageNote = options?.hasImages
    ? "Per ogni pagina è allegata anche l'immagine della slide: integra testo e contenuto visivo.\n\n"
    : "";

  return (
    imageNote +
    pages
      .map(
        (p) =>
          `--- PAGINA ${p.page} ---\n${p.text || "(nessun testo estraibile — usa l'immagine allegata se presente)"}`
      )
      .join("\n\n")
  );
}

function extractJsonPayload(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

export function parseLessonsJson(raw: string): LessonSegment[] {
  const parsed = JSON.parse(extractJsonPayload(raw)) as { lessons?: LessonSegment[] };
  const lessons = parsed.lessons ?? [];

  return lessons
    .filter(
      (l) =>
        l.title &&
        typeof l.startPage === "number" &&
        typeof l.endPage === "number"
    )
    .map((l) => ({
      title: String(l.title).slice(0, 200),
      summary: String(l.summary ?? "").slice(0, 500),
      startPage: l.startPage,
      endPage: l.endPage,
    }));
}

export function mergeAdjacentSegments(
  segments: LessonSegment[],
  totalPages: number
): LessonSegment[] {
  if (segments.length === 0) {
    return [
      {
        title: "Documento completo",
        summary: "Contenuto del PDF.",
        startPage: 1,
        endPage: totalPages,
      },
    ];
  }

  const sorted = [...segments].sort((a, b) => a.startPage - b.startPage);
  const merged: LessonSegment[] = [];
  let current = { ...sorted[0] };

  for (let i = 1; i < sorted.length; i++) {
    const next = sorted[i];
    if (
      next.startPage <= current.endPage + 1 &&
      current.title === next.title
    ) {
      current.endPage = Math.max(current.endPage, next.endPage);
      current.summary = next.summary;
    } else {
      merged.push(current);
      current = { ...next };
    }
  }
  merged.push(current);

  return merged;
}
