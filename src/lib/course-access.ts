import { prisma } from "./prisma";

export type CourseRole = "owner" | "shared";

export function accessibleCourseWhere(userId: string) {
  return {
    OR: [{ userId }, { shares: { some: { userId } } }],
  };
}

export function accessiblePdfWhere(userId: string) {
  return {
    course: accessibleCourseWhere(userId),
  };
}

export async function getCourseRole(
  userId: string,
  courseId: string
): Promise<CourseRole | null> {
  const course = await prisma.course.findFirst({
    where: { id: courseId, ...accessibleCourseWhere(userId) },
    select: { userId: true },
  });
  if (!course) return null;
  return course.userId === userId ? "owner" : "shared";
}
