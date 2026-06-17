import type { PageText } from "./pdf-extract";
import type { LessonSegment } from "./ollama";

const PAGES_PER_CHUNK = 10;

const SECTION_PATTERN =
  /^(lezione|capitolo|chapter|parte|sezione|unità|modulo|\d+[\.\)])\s*/i;

function firstLine(text: string): string {
  return text.split(/\s+/).slice(0, 12).join(" ").trim();
}

function titleFromPages(pages: PageText[], start: number, end: number): string {
  for (const p of pages) {
    if (p.page < start || p.page > end) continue;
    const line = firstLine(p.text);
    if (line.length >= 4 && line.length <= 100) return line;
  }
  return `Sezione pagine ${start}–${end}`;
}

function summaryFromPages(pages: PageText[], start: number, end: number): string {
  const text = pages
    .filter((p) => p.page >= start && p.page <= end)
    .map((p) => p.text)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return "Contenuto visivo delle slide.";
  return text.length > 240 ? `${text.slice(0, 237)}...` : text;
}

function detectSectionStarts(pages: PageText[]): number[] {
  const starts = [1];

  for (const p of pages) {
    if (p.page === 1) continue;
    const text = p.text.trim();
    if (!text) continue;

    const shortTitle = text.length > 0 && text.length < 100;
    const first = firstLine(text);
    const looksLikeSection =
      SECTION_PATTERN.test(first) || (shortTitle && text.split(/\s+/).length <= 12);

    if (looksLikeSection && starts[starts.length - 1] !== p.page) {
      starts.push(p.page);
    }
  }

  return starts;
}

export function extractLessonsFallback(
  pages: PageText[],
  totalPages: number
): LessonSegment[] {
  if (totalPages <= 0) return [];

  const sectionStarts = detectSectionStarts(pages);

  if (sectionStarts.length >= 2) {
    const lessons: LessonSegment[] = [];
    for (let i = 0; i < sectionStarts.length; i++) {
      const start = sectionStarts[i];
      const end =
        i + 1 < sectionStarts.length
          ? sectionStarts[i + 1] - 1
          : totalPages;
      lessons.push({
        title: titleFromPages(pages, start, end),
        summary: summaryFromPages(pages, start, end),
        startPage: start,
        endPage: end,
      });
    }
    return lessons;
  }

  const lessons: LessonSegment[] = [];
  for (let start = 1; start <= totalPages; start += PAGES_PER_CHUNK) {
    const end = Math.min(start + PAGES_PER_CHUNK - 1, totalPages);
    lessons.push({
      title: titleFromPages(pages, start, end),
      summary: summaryFromPages(pages, start, end),
      startPage: start,
      endPage: end,
    });
  }
  return lessons;
}
