import { NextResponse } from "next/server";
import { unlink } from "fs/promises";
import { prisma } from "@/lib/prisma";
import { accessiblePdfWhere } from "@/lib/course-access";
import { requireUser, unauthorized } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id } = await params;

  const pdf = await prisma.pdfDocument.findFirst({
    where: { id, ...accessiblePdfWhere(user.id), course: { userId: user.id } },
  });

  if (!pdf) {
    return NextResponse.json({ error: "PDF non trovato" }, { status: 404 });
  }

  try {
    await unlink(pdf.filePath).catch(() => null);
  } catch {
    // file già rimosso
  }

  await prisma.pdfDocument.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
