import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, unauthorized } from "@/lib/session";
import { getCourseRole } from "@/lib/course-access";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id: courseId } = await params;
  const role = await getCourseRole(user.id, courseId);

  if (role !== "owner") {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  const shares = await prisma.courseShare.findMany({
    where: { courseId },
    include: {
      user: { select: { id: true, email: true, name: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(
    shares.map((share) => ({
      userId: share.user.id,
      email: share.user.email,
      name: share.user.name,
      sharedAt: share.createdAt,
    }))
  );
}

const postSchema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id: courseId } = await params;
  const role = await getCourseRole(user.id, courseId);

  if (role !== "owner") {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  const { email } = postSchema.parse(await request.json());
  const target = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true, email: true, name: true },
  });

  if (!target) {
    return NextResponse.json(
      { error: "Utente non trovato. Deve registrarsi prima su ABStudy." },
      { status: 404 }
    );
  }

  if (target.id === user.id) {
    return NextResponse.json(
      { error: "Non puoi condividere un corso con te stesso" },
      { status: 400 }
    );
  }

  const existing = await prisma.courseShare.findUnique({
    where: {
      courseId_userId: { courseId, userId: target.id },
    },
  });

  if (existing) {
    return NextResponse.json(
      { error: "Corso già condiviso con questo utente" },
      { status: 409 }
    );
  }

  const share = await prisma.courseShare.create({
    data: {
      courseId,
      userId: target.id,
      sharedById: user.id,
    },
    include: {
      user: { select: { id: true, email: true, name: true } },
    },
  });

  return NextResponse.json(
    {
      userId: share.user.id,
      email: share.user.email,
      name: share.user.name,
      sharedAt: share.createdAt,
    },
    { status: 201 }
  );
}
