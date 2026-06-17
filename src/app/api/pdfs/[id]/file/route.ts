import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { prisma } from "@/lib/prisma";
import { accessiblePdfWhere } from "@/lib/course-access";
import { requireUser, unauthorized } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id } = await params;

  const pdf = await prisma.pdfDocument.findFirst({
    where: {
      id,
      ...accessiblePdfWhere(user.id),
    },
  });

  if (!pdf) {
    return NextResponse.json({ error: "PDF non trovato" }, { status: 404 });
  }

  const buffer = await readFile(pdf.filePath);

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${pdf.title}.pdf"`,
    },
  });
}
