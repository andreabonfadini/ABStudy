import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireUser, unauthorized } from "@/lib/session";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      email: true,
      name: true,
      image: true,
      passwordHash: true,
      createdAt: true,
      _count: {
        select: {
          courses: true,
          sharedCourses: true,
        },
      },
    },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "Utente non trovato" }, { status: 404 });
  }

  return NextResponse.json({
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    image: dbUser.image,
    hasPassword: Boolean(dbUser.passwordHash),
    createdAt: dbUser.createdAt,
    ownedCourses: dbUser._count.courses,
    sharedCourses: dbUser._count.sharedCourses,
  });
}

const patchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  password: z.string().min(6).optional(),
});

export async function PATCH(request: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = patchSchema.parse(await request.json());
  const data: { name?: string; passwordHash?: string } = {};

  if (body.name !== undefined) {
    data.name = body.name.trim();
  }

  if (body.password) {
    data.passwordHash = await bcrypt.hash(body.password, 12);
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nessuna modifica" }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data,
    select: {
      id: true,
      email: true,
      name: true,
      image: true,
      passwordHash: true,
    },
  });

  return NextResponse.json({
    id: updated.id,
    email: updated.email,
    name: updated.name,
    image: updated.image,
    hasPassword: Boolean(updated.passwordHash),
  });
}
