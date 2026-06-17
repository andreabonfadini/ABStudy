import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { accessiblePdfWhere } from "@/lib/course-access";
import { requireUser, unauthorized } from "@/lib/session";

type Params = { params: Promise<{ lessonId: string }> };

const patchSchema = z.object({
  completed: z.boolean().nullable(),
});

export async function PATCH(request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { lessonId } = await params;
  const { completed } = patchSchema.parse(await request.json());

  const lesson = await prisma.lesson.findFirst({
    where: {
      id: lessonId,
      pdf: accessiblePdfWhere(user.id),
    },
  });

  if (!lesson) {
    return NextResponse.json({ error: "Lezione non trovata" }, { status: 404 });
  }

  if (completed === null) {
    await prisma.lessonCompletion.deleteMany({
      where: { lessonId, userId: user.id },
    });
    return NextResponse.json({ lessonId, completed: null, completionOverridden: false });
  }

  const record = await prisma.lessonCompletion.upsert({
    where: {
      lessonId_userId: { lessonId, userId: user.id },
    },
    create: { lessonId, userId: user.id, completed },
    update: { completed },
  });

  return NextResponse.json({
    lessonId,
    completed: record.completed,
    completionOverridden: true,
  });
}
