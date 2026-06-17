import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";

type Props = { searchParams: Promise<{ registered?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const session = await auth();
  if (session) redirect("/dashboard");

  const { registered } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="type-ui-title text-center">ABStudy</h1>
        <p className="type-ui-meta mt-1.5 text-center">
          Accedi per gestire le tue slide
        </p>
        {registered && (
          <p className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-center text-sm text-green-800">
            Registrazione completata. Ora puoi accedere.
          </p>
        )}
        <div className="mt-8">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
