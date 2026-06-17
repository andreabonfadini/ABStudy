import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { accessiblePdfWhere } from "@/lib/course-access";
import { requireUser, unauthorized } from "@/lib/session";
import {
  buildLessonOverridesMap,
  computeCourseProgressByPages,
  getLessonsWithStatus,
} from "@/lib/progress";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id } = await params;

  const pdf = await prisma.pdfDocument.findFirst({
    where: { id, ...accessiblePdfWhere(user.id) },
    include: {
      lessons: { orderBy: { order: "asc" } },
      progress: { where: { userId: user.id } },
      course: {
        select: {
          id: true,
          name: true,
          pdfs: {
            include: { progress: { where: { userId: user.id } } },
          },
        },
      },
    },
  });

  if (!pdf) {
    return NextResponse.json({ error: "PDF non trovato" }, { status: 404 });
  }

  const progress = pdf.progress[0] ?? null;
  const currentPage = progress?.currentPage ?? 1;

  const completions = await prisma.lessonCompletion.findMany({
    where: {
      userId: user.id,
      lessonId: { in: pdf.lessons.map((l) => l.id) },
    },
    select: { lessonId: true, completed: true },
  });
  const overrides = buildLessonOverridesMap(completions);

  const coursePdfProgress = pdf.course.pdfs.map((p) => ({
    totalPages: p.totalPages,
    currentPage: p.progress[0]?.currentPage ?? 0,
  }));
  const courseProgress = computeCourseProgressByPages(coursePdfProgress);

  return NextResponse.json({
    id: pdf.id,
    title: pdf.title,
    totalPages: pdf.totalPages,
    status: pdf.status,
    courseId: pdf.course.id,
    courseName: pdf.course.name,
    currentPage,
    completed: progress?.completedAt != null,
    courseProgress: courseProgress.percent,
    lessons: getLessonsWithStatus(pdf.lessons, currentPage, overrides),
  });
}

const patchSchema = z.object({
  currentPage: z.number().int().min(1),
});

export async function PATCH(request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const body = patchSchema.parse(await request.json());

  const pdf = await prisma.pdfDocument.findFirst({
    where: { id, ...accessiblePdfWhere(user.id) },
  });

  if (!pdf) {
    return NextResponse.json({ error: "PDF non trovato" }, { status: 404 });
  }

  const completedAt =
    pdf.totalPages > 0 && body.currentPage >= pdf.totalPages
      ? new Date()
      : null;

  const progress = await prisma.readingProgress.upsert({
    where: { pdfId_userId: { pdfId: id, userId: user.id } },
    create: {
      pdfId: id,
      userId: user.id,
      currentPage: body.currentPage,
      completedAt,
    },
    update: {
      currentPage: body.currentPage,
      completedAt,
    },
  });

  return NextResponse.json(progress);
}
