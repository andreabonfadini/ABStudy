import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCourseRole } from "@/lib/course-access";
import { requireUser, unauthorized } from "@/lib/session";
import { savePdfFile } from "@/lib/upload";
import { processPdfLessons } from "@/lib/ai-lessons";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id: courseId } = await params;

  const role = await getCourseRole(user.id, courseId);

  if (role !== "owner") {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }

  const course = await prisma.course.findFirst({
    where: { id: courseId, userId: user.id },
  });

  if (!course) {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "File PDF richiesto" }, { status: 400 });
  }

  if (file.type !== "application/pdf" && !file.name.endsWith(".pdf")) {
    return NextResponse.json({ error: "Solo file PDF" }, { status: 400 });
  }

  const { filePath, originalName } = await savePdfFile(file, courseId);

  const pdf = await prisma.pdfDocument.create({
    data: {
      courseId,
      title: originalName.replace(/\.pdf$/i, ""),
      filePath,
      status: "processing",
    },
  });

  processPdfLessons(pdf.id, filePath).catch(console.error);

  return NextResponse.json(pdf, { status: 201 });
}
