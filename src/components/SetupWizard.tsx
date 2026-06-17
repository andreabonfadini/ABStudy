"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type GroqModel = {
  id: string;
  name: string;
  description: string;
};

type SetupData = {
  groqModels: GroqModel[];
  groqModel: string;
};

export function SetupWizard({ initial }: { initial: SetupData }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [groqApiKey, setGroqApiKey] = useState("");
  const [groqModel, setGroqModel] = useState(initial.groqModel);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function completeSetup(skip = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          skip
            ? { skip: true }
            : { groqApiKey: groqApiKey.trim(), groqModel, aiProvider: "groq" }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Setup fallito");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <div className="mb-8 flex items-center gap-2">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className={`h-1.5 flex-1 rounded-full ${
              n <= step ? "bg-blue-600" : "bg-zinc-200"
            }`}
          />
        ))}
      </div>

      {step === 1 && (
        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          <h1 className="type-ui-title">Benvenuto in ABStudy</h1>
          <p className="type-ui-meta mt-3">
            Per analizzare le slide con l&apos;AI ti serve una chiave API Groq.
            È gratuita e si ottiene in pochi minuti su{" "}
            <a
              href="https://console.groq.com/keys"
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 hover:underline"
            >
              console.groq.com
            </a>
            .
          </p>
          <p className="type-ui-meta mt-2">
            La chiave resta nel tuo account, cifrata nel database. Non la
            condividiamo con altri utenti.
          </p>
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Configura Groq
            </button>
            <button
              type="button"
              onClick={() => completeSetup(true)}
              disabled={loading}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-50 disabled:opacity-50"
            >
              Salta per ora
            </button>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="type-ui-heading">Chiave API Groq</h2>
          <p className="type-ui-meta mt-2">
            Incolla la chiave che inizia con <code>gsk_</code>
          </p>
          <input
            type="password"
            value={groqApiKey}
            onChange={(e) => setGroqApiKey(e.target.value)}
            placeholder="gsk_..."
            className="mt-4 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            autoComplete="off"
          />
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm"
            >
              Indietro
            </button>
            <button
              type="button"
              disabled={groqApiKey.trim().length < 10 || loading}
              onClick={() => setStep(3)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Avanti
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="type-ui-heading">Scegli il modello</h2>
          <ul className="mt-4 space-y-2">
            {initial.groqModels.slice(0, 4).map((model) => (
              <li key={model.id}>
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${
                    groqModel === model.id
                      ? "border-blue-400 bg-blue-50"
                      : "border-zinc-100"
                  }`}
                >
                  <input
                    type="radio"
                    name="groqModel"
                    value={model.id}
                    checked={groqModel === model.id}
                    onChange={() => setGroqModel(model.id)}
                    className="mt-1"
                  />
                  <div>
                    <p className="font-medium">{model.name}</p>
                    <p className="text-sm text-zinc-500">{model.description}</p>
                  </div>
                </label>
              </li>
            ))}
          </ul>
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm"
            >
              Indietro
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => completeSetup(false)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "Verifica..." : "Completa setup"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
