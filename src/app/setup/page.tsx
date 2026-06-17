import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { needsOnboarding } from "@/lib/services-health";
import { GROQ_MODELS } from "@/lib/groq-models";
import { SetupWizard } from "@/components/SetupWizard";

export default async function SetupPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const onboardingRequired = await needsOnboarding(session.user.id);
  if (!onboardingRequired) redirect("/dashboard");

  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-12">
      <SetupWizard
        initial={{
          groqModels: GROQ_MODELS,
          groqModel: "llama-3.3-70b-versatile",
        }}
      />
    </main>
  );
}
