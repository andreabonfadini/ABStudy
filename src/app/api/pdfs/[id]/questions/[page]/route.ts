import { NextResponse } from "next/server";
import { requireUser, unauthorized } from "@/lib/session";
import { suggestSlideQuestionsWithGroq } from "@/lib/groq";
import { isGroqKeyConfigured } from "@/lib/groq-credentials";
import { getSlideContextForAi } from "@/lib/slide-ai-context";

type Params = { params: Promise<{ id: string; page: string }> };

export async function POST(_request: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { id, page: pageStr } = await params;
  const page = parseInt(pageStr, 10);

  if (isNaN(page) || page < 1) {
    return NextResponse.json({ error: "Pagina non valida" }, { status: 400 });
  }

  const context = await getSlideContextForAi(id, page, user.id);
  if (!context) {
    return NextResponse.json({ error: "PDF non trovato" }, { status: 404 });
  }

  if (!isGroqKeyConfigured(context.groqApiKey)) {
    return NextResponse.json(
      {
        error:
          "Groq non configurato. Inserisci la tua chiave API in Impostazioni o nel setup iniziale.",
      },
      { status: 503 }
    );
  }

  try {
    const questions = await suggestSlideQuestionsWithGroq({
      pageText: context.pageText,
      pageImageBase64: context.pageImageBase64,
      page: context.page,
      totalPages: context.totalPages,
      lessonTitle: context.lessonTitle,
      lessonSummary: context.lessonSummary,
      pdfTitle: context.pdf.title,
      model: context.groqModel,
      apiKey: context.groqApiKey,
    });

    return NextResponse.json({ questions, page });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Errore Groq";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
