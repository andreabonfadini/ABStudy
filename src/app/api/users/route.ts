import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, unauthorized } from "@/lib/session";

export async function GET(request: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { searchParams } = new URL(request.url);
  const email = searchParams.get("email")?.trim().toLowerCase() ?? "";

  if (email.length < 3) {
    return NextResponse.json(
      { error: "Inserisci almeno 3 caratteri dell'email" },
      { status: 400 }
    );
  }

  const users = await prisma.user.findMany({
    where: {
      email: { contains: email, mode: "insensitive" },
      NOT: { id: user.id },
    },
    select: {
      id: true,
      email: true,
      name: true,
      image: true,
    },
    orderBy: { email: "asc" },
    take: 20,
  });

  return NextResponse.json(users);
}
