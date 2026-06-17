export const DEFAULT_GROQ_VISION_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";

export const GROQ_VISION_MAX_IMAGES = 5;

export function getGroqVisionModel() {
  return process.env.GROQ_VISION_MODEL ?? DEFAULT_GROQ_VISION_MODEL;
}

export type GroqImageInput = {
  page: number;
  base64: string;
};

export type GroqContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type GroqMessage = {
  role: "system" | "user" | "assistant";
  content: string | GroqContentPart[];
};

export function buildVisionUserMessage(
  instructions: string,
  textBlock: string,
  images: GroqImageInput[]
): GroqMessage {
  const parts: GroqContentPart[] = [
    {
      type: "text",
      text: `${instructions}\n\n${textBlock}`,
    },
  ];

  for (const image of images.slice(0, GROQ_VISION_MAX_IMAGES)) {
    parts.push({
      type: "text",
      text: `--- Immagine della slide (pagina ${image.page}) ---`,
    });
    parts.push({
      type: "image_url",
      image_url: {
        url: `data:image/jpeg;base64,${image.base64}`,
      },
    });
  }

  return { role: "user", content: parts };
}
