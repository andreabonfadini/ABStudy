import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, unauthorized } from "@/lib/session";
import { getCourseRole } from "@/lib/course-access";

type Params = { params: Promise<{ id: string; userId: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id: courseId, userId: targetUserId } = await params;
  const role = await getCourseRole(user.id, courseId);

  if (role !== "owner") {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  const share = await prisma.courseShare.findUnique({
    where: {
      courseId_userId: { courseId, userId: targetUserId },
    },
  });

  if (!share) {
    return NextResponse.json({ error: "Condivisione non trovata" }, { status: 404 });
  }

  await prisma.courseShare.delete({
    where: { id: share.id },
  });

  return NextResponse.json({ ok: true });
}
