import type { Lesson, PdfDocument, ReadingProgress } from "@/generated/prisma/client";

export type LessonWithStatus = Lesson & {
  completed: boolean;
  completionOverridden: boolean;
};

export type PdfProgressInput = {
  totalPages: number;
  currentPage: number;
};

export type LessonCompletionRecord = {
  lessonId: string;
  completed: boolean;
};

export function buildLessonOverridesMap(
  completions: LessonCompletionRecord[]
): Map<string, boolean> {
  return new Map(completions.map((c) => [c.lessonId, c.completed]));
}

export function isLessonAutoCompleted(
  lesson: Pick<Lesson, "endPage">,
  currentPage: number
): boolean {
  return currentPage >= lesson.endPage;
}

export function resolveLessonCompleted(
  lesson: Pick<Lesson, "id" | "endPage">,
  currentPage: number,
  overrides: Map<string, boolean>
): { completed: boolean; completionOverridden: boolean } {
  if (overrides.has(lesson.id)) {
    return {
      completed: overrides.get(lesson.id)!,
      completionOverridden: true,
    };
  }
  return {
    completed: isLessonAutoCompleted(lesson, currentPage),
    completionOverridden: false,
  };
}

export function isPdfCompleted(
  pdf: Pick<PdfDocument, "totalPages">,
  progress: Pick<ReadingProgress, "currentPage"> | null
): boolean {
  if (!progress || pdf.totalPages === 0) return false;
  return progress.currentPage >= pdf.totalPages;
}

export function getLessonsWithStatus<
  T extends Pick<Lesson, "id" | "endPage">,
>(lessons: T[], currentPage: number, overrides: Map<string, boolean> = new Map()) {
  return lessons.map((lesson) => {
    const { completed, completionOverridden } = resolveLessonCompleted(
      lesson,
      currentPage,
      overrides
    );
    return { ...lesson, completed, completionOverridden };
  });
}

export function computeCourseProgressByPages(
  pdfs: PdfProgressInput[]
): { completed: number; total: number; percent: number } {
  let total = 0;
  let completed = 0;

  for (const pdf of pdfs) {
    if (pdf.totalPages <= 0) continue;
    total += pdf.totalPages;
    completed += Math.min(Math.max(pdf.currentPage, 0), pdf.totalPages);
  }

  if (total === 0) return { completed: 0, total: 0, percent: 0 };

  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

/** @deprecated Usa computeCourseProgressByPages */
export function computeCourseProgress(pdfs: PdfProgressInput[]) {
  return computeCourseProgressByPages(pdfs);
}

export function computePdfProgressPercent(
  pdf: PdfProgressInput
): number {
  if (pdf.totalPages <= 0) return 0;
  return Math.round(
    (Math.min(Math.max(pdf.currentPage, 0), pdf.totalPages) / pdf.totalPages) * 100
  );
}

export function getCurrentLesson<
  T extends Pick<Lesson, "id" | "order" | "startPage" | "endPage">,
>(lessons: T[], currentPage: number, overrides: Map<string, boolean> = new Map()): T | null {
  const sorted = [...lessons].sort((a, b) => a.order - b.order);
  const isComplete = (lesson: T) =>
    resolveLessonCompleted(lesson, currentPage, overrides).completed;

  return (
    sorted.find(
      (lesson) => currentPage >= lesson.startPage && currentPage <= lesson.endPage
    ) ??
    sorted.find((lesson) => !isComplete(lesson)) ??
    null
  );
}
