import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { CourseDetailClient } from "@/components/CourseDetail";

type Props = { params: Promise<{ id: string }> };

export default async function CoursePage({ params }: Props) {
  const session = await auth();
  if (!session) redirect("/login");

  const { id } = await params;

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <CourseDetailClient courseId={id} />
      </main>
    </>
  );
}
