import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser, unauthorized } from "@/lib/session";
import { pullOllamaModel, isOllamaAvailable } from "@/lib/ollama";

const schema = z.object({
  model: z.string().min(1).max(100),
});

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const { model } = schema.parse(await request.json());

  if (!(await isOllamaAvailable())) {
    return NextResponse.json(
      { error: "Ollama non è in esecuzione" },
      { status: 503 }
    );
  }

  try {
    await pullOllamaModel(model);
    return NextResponse.json({ ok: true, model });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Download fallito";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
