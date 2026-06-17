export type GroqModel = {
  id: string;
  name: string;
  description: string;
  tags: string[];
};

export const GROQ_VISION_MODELS: GroqModel[] = [
  {
    id: "meta-llama/llama-4-scout-17b-16e-instruct",
    name: "Llama 4 Scout 17B",
    description:
      "Modello vision per slide con grafici e immagini. Usato automaticamente per spiegazioni e analisi visiva.",
    tags: ["vision", "consigliato"],
  },
];

export const GROQ_MODELS: GroqModel[] = [
  {
    id: "llama-3.3-70b-versatile",
    name: "Llama 3.3 70B",
    description: "Ottimo per analisi approfondite delle slide. Consigliato.",
    tags: ["consigliato", "qualità"],
  },
  {
    id: "llama-3.1-8b-instant",
    name: "Llama 3.1 8B Instant",
    description: "Veloce ed economico, buono per PDF brevi.",
    tags: ["veloce"],
  },
  {
    id: "mixtral-8x7b-32768",
    name: "Mixtral 8x7B",
    description: "Contesto lungo, utile per PDF con molte pagine.",
    tags: ["contesto lungo"],
  },
  {
    id: "gemma2-9b-it",
    name: "Gemma 2 9B IT",
    description: "Ottimizzato per l'italiano.",
    tags: ["italiano"],
  },
];

export const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
