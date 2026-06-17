import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, unauthorized } from "@/lib/session";
import {
  buildLessonOverridesMap,
  computeCourseProgressByPages,
  getLessonsWithStatus,
} from "@/lib/progress";
import { accessibleCourseWhere, getCourseRole } from "@/lib/course-access";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id } = await params;
  const role = await getCourseRole(user.id, id);

  if (!role) {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }

  const course = await prisma.course.findFirst({
    where: { id, ...accessibleCourseWhere(user.id) },
    include: {
      user: { select: { id: true, email: true, name: true } },
      shares: {
        include: {
          user: { select: { id: true, email: true, name: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      pdfs: {
        orderBy: { createdAt: "asc" },
        include: {
          lessons: { orderBy: { order: "asc" } },
          progress: { where: { userId: user.id } },
        },
      },
    },
  });

  if (!course) {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }

  const lessonIds = course.pdfs.flatMap((pdf) => pdf.lessons.map((l) => l.id));
  const completions = await prisma.lessonCompletion.findMany({
    where: { userId: user.id, lessonId: { in: lessonIds } },
    select: { lessonId: true, completed: true },
  });
  const overrides = buildLessonOverridesMap(completions);

  const pdfProgress = course.pdfs.map((pdf) => ({
    totalPages: pdf.totalPages,
    currentPage: pdf.progress[0]?.currentPage ?? 0,
  }));
  const courseProgress = computeCourseProgressByPages(pdfProgress);

  const pdfs = course.pdfs.map((pdf) => {
    const currentPage = pdf.progress[0]?.currentPage ?? 0;
    return {
      id: pdf.id,
      title: pdf.title,
      totalPages: pdf.totalPages,
      status: pdf.status,
      errorMsg: pdf.errorMsg,
      createdAt: pdf.createdAt,
      currentPage,
      completed: pdf.totalPages > 0 && currentPage >= pdf.totalPages,
      lessons: getLessonsWithStatus(pdf.lessons, currentPage, overrides),
    };
  });

  return NextResponse.json({
    id: course.id,
    name: course.name,
    createdAt: course.createdAt,
    role,
    owner:
      role === "shared"
        ? {
            email: course.user.email,
            name: course.user.name,
          }
        : null,
    shares:
      role === "owner"
        ? course.shares.map((share) => ({
            userId: share.user.id,
            email: share.user.email,
            name: share.user.name,
            sharedAt: share.createdAt,
          }))
        : [],
    progress: courseProgress,
    pdfs,
  });
}
