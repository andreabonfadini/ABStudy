import type { LessonSegment } from "./lesson-types";
import { extractLessonsWithOllama, isOllamaAvailable, modelMatches, listOllamaModels } from "./ollama";
import { extractLessonsWithGroq } from "./groq";
import { isGroqKeyConfigured } from "./groq-credentials";
import { extractLessonsFallback } from "./fallback-lessons";

export type { LessonSegment } from "./lesson-types";

export async function processPdfLessons(pdfId: string, filePath: string) {
  const { prisma } = await import("./prisma");
  const { extractTextPerPage } = await import("./pdf-extract");
  const { getUserAiSettings } = await import("./services-health");

  try {
    const pdf = await prisma.pdfDocument.findUnique({
      where: { id: pdfId },
      include: { course: { select: { userId: true } } },
    });
    if (!pdf) return;

    const userId = pdf.course.userId;
    const aiSettings = await getUserAiSettings(userId);
    const groqReady = isGroqKeyConfigured(aiSettings.groqApiKey);

    const { totalPages, pages } = await extractTextPerPage(filePath);

    await prisma.pdfDocument.update({
      where: { id: pdfId },
      data: { totalPages },
    });

    let lessons: LessonSegment[];
    let infoMsg: string | null = null;

    if (pages.every((p) => !p.text.trim()) && !groqReady) {
      lessons = [
        {
          title: "Documento completo",
          summary: "PDF senza testo estraibile. Visualizza tutte le pagine.",
          startPage: 1,
          endPage: totalPages,
        },
      ];
    } else if (aiSettings.aiProvider === "groq" && groqReady) {
      try {
        lessons = await extractLessonsWithGroq(
          pages,
          totalPages,
          aiSettings.groqModel,
          filePath,
          aiSettings.groqApiKey
        );
        infoMsg = `Lezioni generate con Groq vision (${aiSettings.groqModel})`;
      } catch (err) {
        console.error("Groq fallito, provo Ollama o fallback:", err);
        const ollamaResult = await tryOllamaLessons(pages, totalPages, aiSettings.ollamaModel);
        if (ollamaResult) {
          lessons = ollamaResult.lessons;
          infoMsg = ollamaResult.infoMsg;
        } else {
          lessons = extractLessonsFallback(pages, totalPages);
          infoMsg =
            err instanceof Error
              ? `Suddivisione automatica: Groq non ha risposto (${err.message})`
              : "Suddivisione automatica: Groq non ha risposto.";
        }
      }
    } else if (aiSettings.aiProvider === "ollama") {
      const ollamaResult = await tryOllamaLessons(pages, totalPages, aiSettings.ollamaModel);
      if (ollamaResult) {
        lessons = ollamaResult.lessons;
        infoMsg = ollamaResult.infoMsg;
      } else {
        lessons = extractLessonsFallback(pages, totalPages);
        infoMsg =
          "Suddivisione automatica: avvia Ollama o configura Groq nelle impostazioni.";
      }
    } else {
      lessons = extractLessonsFallback(pages, totalPages);
      infoMsg =
        "Suddivisione automatica: configura la chiave Groq in Impostazioni.";
    }

    if (lessons.length === 0) {
      lessons = extractLessonsFallback(pages, totalPages);
    }

    await prisma.lesson.deleteMany({ where: { pdfId } });
    await prisma.lesson.createMany({
      data: lessons.map((l, i) => ({
        pdfId,
        order: i,
        title: l.title,
        summary: l.summary,
        startPage: l.startPage,
        endPage: l.endPage,
      })),
    });

    await prisma.pdfDocument.update({
      where: { id: pdfId },
      data: { status: "ready", errorMsg: infoMsg },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Errore elaborazione";
    console.error("processPdfLessons error:", err);
    await prisma.pdfDocument.update({
      where: { id: pdfId },
      data: { status: "error", errorMsg: message },
    });
  }
}

async function tryOllamaLessons(
  pages: Awaited<ReturnType<typeof import("./pdf-extract").extractTextPerPage>>["pages"],
  totalPages: number,
  ollamaModel: string
): Promise<{ lessons: LessonSegment[]; infoMsg: string } | null> {
  const ollamaUp = await isOllamaAvailable();
  if (!ollamaUp) return null;

  const installed = await listOllamaModels().catch(() => []);
  const modelReady = installed.some((m) => modelMatches(m.name, ollamaModel));
  if (!modelReady) return null;

  try {
    const lessons = await extractLessonsWithOllama(pages, totalPages, ollamaModel);
    return {
      lessons,
      infoMsg: `Lezioni generate con Ollama (${ollamaModel})`,
    };
  } catch (err) {
    console.error("Ollama fallito:", err);
    return null;
  }
}
