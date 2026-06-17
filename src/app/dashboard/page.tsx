import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { needsOnboarding } from "@/lib/services-health";
import { AppHeader } from "@/components/AppHeader";
import { DashboardClient } from "@/components/Dashboard";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  if (await needsOnboarding(session.user.id)) {
    redirect("/setup");
  }

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <DashboardClient />
      </main>
    </>
  );
}
