import { prisma } from "@/lib/prisma";
import { extractTextFromPage } from "@/lib/pdf-extract";
import { renderPageToJpegBase64 } from "@/lib/pdf-render";
import { getUserAiSettings } from "@/lib/services-health";
import { accessibleCourseWhere } from "@/lib/course-access";
import { getCurrentLesson } from "@/lib/progress";

export async function getSlideContextForAi(
  pdfId: string,
  page: number,
  userId: string
) {
  const pdf = await prisma.pdfDocument.findFirst({
    where: { id: pdfId, course: accessibleCourseWhere(userId) },
    include: {
      lessons: { orderBy: { order: "asc" } },
    },
  });

  if (!pdf) return null;

  const [{ text, totalPages }, pageImageBase64] = await Promise.all([
    extractTextFromPage(pdf.filePath, page),
    renderPageToJpegBase64(pdf.filePath, page),
  ]);
  const aiSettings = await getUserAiSettings(userId);
  const lesson = getCurrentLesson(pdf.lessons, page);

  return {
    pdf,
    pageText: text,
    pageImageBase64,
    page,
    totalPages,
    groqModel: aiSettings.groqModel,
    groqApiKey: aiSettings.groqApiKey,
    lessonTitle: lesson?.title,
    lessonSummary: lesson?.summary,
  };
}
