"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type ServiceStatus = {
  id: string;
  name: string;
  status: "online" | "offline" | "degraded";
  message: string;
  latencyMs?: number;
};

type InstalledModel = {
  name: string;
  size: string;
  modifiedAt?: string;
  selected: boolean;
};

type RecommendedModel = {
  id: string;
  name: string;
  sizeLabel: string;
  description: string;
  tags: string[];
  installed: boolean;
  installedName: string | null;
  installedSize: string | null;
};

type GroqModel = {
  id: string;
  name: string;
  description: string;
  tags: string[];
};

type SettingsData = {
  aiProvider: "ollama" | "groq";
  ollamaBaseUrl: string;
  ollamaModel: string;
  groqModel: string;
  selectedModel: string;
  selectedModelReady: boolean;
  groqConfigured: boolean;
  groqApiKeyHint: string | null;
  hasUserGroqKey: boolean;
  groqModels: GroqModel[];
  services: ServiceStatus[];
  installed: InstalledModel[];
  recommended: RecommendedModel[];
};

export function SettingsClient() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pulling, setPulling] = useState<string | null>(null);
  const [pullError, setPullError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [groqApiKey, setGroqApiKey] = useState("");

  const fetchSettings = useCallback(async () => {
    const res = await fetch("/api/settings");
    if (res.ok) setData(await res.json());
    setLoading(false);
  }, []);

  const refreshServices = useCallback(async () => {
    const res = await fetch("/api/settings/services");
    if (res.ok) {
      const { services } = await res.json();
      setData((prev) => (prev ? { ...prev, services } : prev));
    }
  }, []);

  useEffect(() => {
    fetchSettings();
    const interval = setInterval(refreshServices, 10000);
    return () => clearInterval(interval);
  }, [fetchSettings, refreshServices]);

  async function patchSettings(patch: {
    aiProvider?: "ollama" | "groq";
    ollamaModel?: string;
    groqModel?: string;
    groqApiKey?: string;
    clearGroqApiKey?: boolean;
  }) {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Salvataggio fallito");
      await fetchSettings();
      setGroqApiKey("");
      setMessage("Impostazioni salvate");
    } catch {
      setMessage("Errore nel salvataggio");
    } finally {
      setSaving(false);
    }
  }

  async function pullModel(modelId: string) {
    setPulling(modelId);
    setPullError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/ollama/pull", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: modelId }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Download fallito");
      setMessage(`Modello ${modelId} scaricato con successo`);
      await fetchSettings();
    } catch (err) {
      setPullError(err instanceof Error ? err.message : "Download fallito");
    } finally {
      setPulling(null);
    }
  }

  if (loading) {
    return <p className="text-zinc-500">Caricamento impostazioni...</p>;
  }

  if (!data) {
    return <p className="text-red-600">Impossibile caricare le impostazioni</p>;
  }

  return (
    <div className="space-y-8">
      <div>
        <Link href="/dashboard" className="text-sm text-blue-600 hover:underline">
          ← Dashboard
        </Link>
        <h1 className="type-ui-title mt-2">Impostazioni</h1>
        <p className="type-ui-meta mt-1.5">
          Provider AI, monitor servizi e modelli
        </p>
      </div>

      {message && (
        <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
          {message}
        </p>
      )}
      {pullError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {pullError}
        </p>
      )}

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="type-ui-heading">Provider AI</h2>
        <p className="type-ui-meta mt-1.5">
          Scegli come analizzare le slide al caricamento
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <ProviderCard
            title="Groq API"
            description="Cloud, veloce. Inserisci la tua chiave API personale"
            active={data.aiProvider === "groq"}
            disabled={saving}
            onSelect={() => patchSettings({ aiProvider: "groq" })}
            badge={data.groqConfigured ? "Configurata" : "Chiave mancante"}
            badgeOk={data.groqConfigured}
          />
          <ProviderCard
            title="Ollama"
            description="Locale, open source. Nessuna quota cloud"
            active={data.aiProvider === "ollama"}
            disabled={saving}
            onSelect={() => patchSettings({ aiProvider: "ollama" })}
            badge={
              data.services.find((s) => s.id === "ollama")?.status === "online"
                ? "Online"
                : "Offline"
            }
            badgeOk={
              data.services.find((s) => s.id === "ollama")?.status === "online"
            }
          />
        </div>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="type-ui-heading">Stato servizi</h2>
          <button
            type="button"
            onClick={refreshServices}
            className="text-sm text-blue-600 hover:underline"
          >
            Aggiorna
          </button>
        </div>
        <ul className="mt-4 space-y-3">
          {data.services.map((service) => (
            <li
              key={service.id}
              className="flex items-center justify-between rounded-lg border border-zinc-100 px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <StatusDot status={service.status} />
                <div>
                  <p className="font-medium text-foreground">{service.name}</p>
                  <p className="text-sm text-zinc-500">{service.message}</p>
                </div>
              </div>
              <div className="text-right text-xs text-zinc-400">
                <StatusLabel status={service.status} />
                {service.latencyMs != null && (
                  <p className="mt-0.5">{service.latencyMs} ms</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="type-ui-heading">Modello attivo</h2>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <code className="rounded-lg bg-zinc-100 px-3 py-2 text-sm">
            {data.selectedModel}
          </code>
          <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
            {data.aiProvider === "groq" ? "Groq" : "Ollama"}
          </span>
          {data.selectedModelReady ? (
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">
              Pronto
            </span>
          ) : (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              Non disponibile
            </span>
          )}
        </div>
      </section>

      {data.aiProvider === "groq" && (
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="type-ui-heading">Chiave API Groq</h2>
          <p className="type-ui-meta mt-1.5">
            Ottieni una chiave gratuita su{" "}
            <a
              href="https://console.groq.com/keys"
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 hover:underline"
            >
              console.groq.com
            </a>
          </p>
          {data.hasUserGroqKey && data.groqApiKeyHint && (
            <p className="mt-2 text-sm text-green-700">
              Chiave salvata: <code>{data.groqApiKeyHint}</code>
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <input
              type="password"
              value={groqApiKey}
              onChange={(e) => setGroqApiKey(e.target.value)}
              placeholder={data.hasUserGroqKey ? "Nuova chiave gsk_..." : "gsk_..."}
              className="min-w-[240px] flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              autoComplete="off"
            />
            <button
              type="button"
              disabled={saving || groqApiKey.trim().length < 10}
              onClick={() => patchSettings({ groqApiKey: groqApiKey.trim() })}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Salva chiave
            </button>
            {data.hasUserGroqKey && (
              <button
                type="button"
                disabled={saving}
                onClick={() => patchSettings({ clearGroqApiKey: true })}
                className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                Rimuovi
              </button>
            )}
          </div>
        </section>
      )}

      {data.aiProvider === "groq" && (
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="type-ui-heading">Modelli Groq</h2>
          {!data.groqConfigured && (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Inserisci la tua chiave API Groq sopra per abilitare l&apos;analisi delle slide.
            </p>
          )}
          <ul className="mt-4 space-y-2">
            {data.groqModels.map((model) => (
              <li
                key={model.id}
                className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                  data.groqModel === model.id
                    ? "border-blue-300 bg-blue-50"
                    : "border-zinc-100"
                }`}
              >
                <div>
                  <p className="font-medium text-foreground">{model.name}</p>
                  <p className="text-sm text-zinc-500">{model.description}</p>
                  <p className="mt-0.5 font-mono text-xs text-zinc-400">{model.id}</p>
                </div>
                {data.groqModel === model.id ? (
                  <span className="text-xs font-medium text-blue-700">Attivo</span>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => patchSettings({ groqModel: model.id })}
                    className="rounded-lg border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 disabled:opacity-50"
                  >
                    Usa questo
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.aiProvider === "ollama" && (
        <>
          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="type-ui-heading">Modelli Ollama installati</h2>
            <p className="mt-1 text-xs text-zinc-400">{data.ollamaBaseUrl}</p>
            {data.installed.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">
                Nessun modello installato. Scarica uno sotto.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {data.installed.map((model) => (
                  <li
                    key={model.name}
                    className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                      model.selected
                        ? "border-blue-300 bg-blue-50"
                        : "border-zinc-100"
                    }`}
                  >
                    <div>
                      <p className="font-medium text-foreground">{model.name}</p>
                      <p className="text-xs text-zinc-500">{model.size}</p>
                    </div>
                    {model.selected ? (
                      <span className="text-xs font-medium text-blue-700">Attivo</span>
                    ) : (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => patchSettings({ ollamaModel: model.name })}
                        className="rounded-lg border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-50 disabled:opacity-50"
                      >
                        Usa questo
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5">
            <h2 className="type-ui-heading">Scarica modelli Ollama</h2>
            <ul className="mt-4 space-y-3">
              {data.recommended.map((model) => (
                <li
                  key={model.id}
                  className="rounded-lg border border-zinc-100 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">{model.name}</p>
                      <p className="mt-1 text-sm text-zinc-600">{model.description}</p>
                      <p className="mt-1 font-mono text-xs text-zinc-400">{model.id}</p>
                    </div>
                    {model.installed ? (
                      <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-800">
                        Installato
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={
                          pulling !== null ||
                          data.services.find((s) => s.id === "ollama")?.status !==
                            "online"
                        }
                        onClick={() => pullModel(model.id)}
                        className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
                      >
                        {pulling === model.id ? "Download..." : "Scarica"}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function ProviderCard({
  title,
  description,
  active,
  disabled,
  onSelect,
  badge,
  badgeOk,
}: {
  title: string;
  description: string;
  active: boolean;
  disabled: boolean;
  onSelect: () => void;
  badge: string;
  badgeOk: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={`rounded-xl border p-4 text-left transition-all ${
        active
          ? "border-blue-500 bg-blue-50 ring-2 ring-blue-200"
          : "border-zinc-200 hover:border-zinc-300"
      } disabled:opacity-50`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-foreground">{title}</p>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
            badgeOk
              ? "bg-green-100 text-green-800"
              : "bg-amber-100 text-amber-800"
          }`}
        >
          {badge}
        </span>
      </div>
      <p className="mt-2 text-sm text-zinc-500">{description}</p>
    </button>
  );
}

function StatusDot({ status }: { status: ServiceStatus["status"] }) {
  const colors = {
    online: "bg-green-500",
    offline: "bg-red-500",
    degraded: "bg-amber-500",
  };
  return (
    <span
      className={`h-3 w-3 shrink-0 rounded-full ${colors[status]} ${status === "online" ? "animate-pulse" : ""}`}
    />
  );
}

function StatusLabel({ status }: { status: ServiceStatus["status"] }) {
  const labels = {
    online: "Online",
    offline: "Offline",
    degraded: "Degradato",
  };
  const colors = {
    online: "text-green-600",
    offline: "text-red-600",
    degraded: "text-amber-600",
  };
  return <span className={`font-medium ${colors[status]}`}>{labels[status]}</span>;
}
