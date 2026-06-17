import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { accessiblePdfWhere } from "@/lib/course-access";
import { requireUser, unauthorized } from "@/lib/session";

type Params = { params: Promise<{ id: string; page: string }> };

export async function GET(_request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id, page: pageStr } = await params;
  const page = parseInt(pageStr, 10);

  if (isNaN(page) || page < 1) {
    return NextResponse.json({ error: "Pagina non valida" }, { status: 400 });
  }

  const pdf = await prisma.pdfDocument.findFirst({
    where: { id, ...accessiblePdfWhere(user.id) },
  });

  if (!pdf) {
    return NextResponse.json({ error: "PDF non trovato" }, { status: 404 });
  }

  const note = await prisma.note.findUnique({
    where: {
      pdfId_userId_page: { pdfId: id, userId: user.id, page },
    },
  });

  return NextResponse.json({ content: note?.content ?? "" });
}

const putSchema = z.object({
  content: z.string().max(10000),
});

export async function PUT(request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id, page: pageStr } = await params;
  const page = parseInt(pageStr, 10);

  if (isNaN(page) || page < 1) {
    return NextResponse.json({ error: "Pagina non valida" }, { status: 400 });
  }

  const pdf = await prisma.pdfDocument.findFirst({
    where: { id, ...accessiblePdfWhere(user.id) },
  });

  if (!pdf) {
    return NextResponse.json({ error: "PDF non trovato" }, { status: 404 });
  }

  const { content } = putSchema.parse(await request.json());

  const note = await prisma.note.upsert({
    where: {
      pdfId_userId_page: { pdfId: id, userId: user.id, page },
    },
    create: { pdfId: id, userId: user.id, page, content },
    update: { content },
  });

  return NextResponse.json(note);
}
