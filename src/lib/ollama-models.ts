export type RecommendedModel = {
  id: string;
  name: string;
  sizeLabel: string;
  description: string;
  tags: string[];
};

export const RECOMMENDED_MODELS: RecommendedModel[] = [
  {
    id: "llama3.2",
    name: "Llama 3.2",
    sizeLabel: "~2 GB",
    description: "Bilanciato tra qualità e velocità. Consigliato per iniziare.",
    tags: ["consigliato", "italiano"],
  },
  {
    id: "gemma2:2b",
    name: "Gemma 2 2B",
    sizeLabel: "~1.6 GB",
    description: "Leggero, ideale per PC con poca RAM.",
    tags: ["leggero"],
  },
  {
    id: "mistral",
    name: "Mistral 7B",
    sizeLabel: "~4 GB",
    description: "Alta qualità per riassunti più accurati.",
    tags: ["qualità"],
  },
  {
    id: "llama3.1:8b",
    name: "Llama 3.1 8B",
    sizeLabel: "~4.7 GB",
    description: "Modello più capace, richiede più risorse.",
    tags: ["qualità"],
  },
  {
    id: "phi3:mini",
    name: "Phi-3 Mini",
    sizeLabel: "~2.3 GB",
    description: "Compatto e veloce per analisi rapide.",
    tags: ["leggero", "veloce"],
  },
  {
    id: "qwen2.5:3b",
    name: "Qwen 2.5 3B",
    sizeLabel: "~2 GB",
    description: "Buono con testi tecnici e multilingua.",
    tags: ["tecnico"],
  },
];

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}
