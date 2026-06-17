import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, unauthorized } from "@/lib/session";
import {
  computeCourseProgressByPages,
} from "@/lib/progress";
import { accessibleCourseWhere } from "@/lib/course-access";

export async function GET() {
  try {
    const user = await requireUser();
    if (!user) return unauthorized();

    const courses = await prisma.course.findMany({
      where: accessibleCourseWhere(user.id),
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, email: true, name: true } },
        pdfs: {
          include: {
            progress: { where: { userId: user.id } },
          },
        },
      },
    });

    const result = courses.map((course) => {
      const pdfProgress = course.pdfs.map((pdf) => ({
        totalPages: pdf.totalPages,
        currentPage: pdf.progress[0]?.currentPage ?? 0,
      }));
      const progress = computeCourseProgressByPages(pdfProgress);
      const isOwner = course.userId === user.id;

      return {
        id: course.id,
        name: course.name,
        createdAt: course.createdAt,
        pdfCount: course.pdfs.length,
        progress,
        role: isOwner ? "owner" : "shared",
        owner: isOwner
          ? null
          : {
              email: course.user.email,
              name: course.user.name,
            },
      };
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("GET /api/courses:", err);
    return NextResponse.json(
      { error: "Errore nel caricamento dei corsi" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const body = await request.json();
  const name = z.string().min(1).max(200).parse(body.name);

  const course = await prisma.course.create({
    data: { name, userId: user.id },
  });

  return NextResponse.json(course, { status: 201 });
}
