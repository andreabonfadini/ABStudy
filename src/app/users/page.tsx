import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { UsersClient } from "@/components/UsersClient";

export default async function UsersPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="min-h-screen bg-zinc-50">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="type-ui-title mb-6">Utenti e account</h1>
        <UsersClient />
      </main>
    </div>
  );
}
