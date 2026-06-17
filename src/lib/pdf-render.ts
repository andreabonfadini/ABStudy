import { readFile } from "fs/promises";
import { createCanvas } from "@napi-rs/canvas";

const MAX_IMAGE_WIDTH = 1024;
const JPEG_QUALITY = 82;

async function loadPdfDocument(filePath: string) {
  const buffer = await readFile(filePath);
  const data = new Uint8Array(buffer);
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;
  return { doc, data };
}

export async function renderPageToJpegBase64(
  filePath: string,
  pageNumber: number
): Promise<string | null> {
  try {
    const { doc } = await loadPdfDocument(filePath);
    try {
      const page = Math.max(1, Math.min(pageNumber, doc.numPages));
      const pdfPage = await doc.getPage(page);
      const baseViewport = pdfPage.getViewport({ scale: 1 });
      const scale = Math.min(1.8, MAX_IMAGE_WIDTH / baseViewport.width);
      const viewport = pdfPage.getViewport({ scale });

      const canvas = createCanvas(
        Math.floor(viewport.width),
        Math.floor(viewport.height)
      );
      const context = canvas.getContext("2d");

      await pdfPage.render({
        canvas: canvas as unknown as HTMLCanvasElement,
        canvasContext: context as unknown as CanvasRenderingContext2D,
        viewport,
      }).promise;

      return canvas.toBuffer("image/jpeg", JPEG_QUALITY).toString("base64");
    } finally {
      await doc.destroy();
    }
  } catch (err) {
    console.error("renderPageToJpegBase64:", err);
    return null;
  }
}

export async function renderPagesToJpegBase64(
  filePath: string,
  pageNumbers: number[]
): Promise<Map<number, string>> {
  const result = new Map<number, string>();
  if (pageNumbers.length === 0) return result;

  try {
    const { doc } = await loadPdfDocument(filePath);
    try {
      for (const pageNumber of pageNumbers) {
        const page = Math.max(1, Math.min(pageNumber, doc.numPages));
        const pdfPage = await doc.getPage(page);
        const baseViewport = pdfPage.getViewport({ scale: 1 });
        const scale = Math.min(1.8, MAX_IMAGE_WIDTH / baseViewport.width);
        const viewport = pdfPage.getViewport({ scale });

        const canvas = createCanvas(
          Math.floor(viewport.width),
          Math.floor(viewport.height)
        );
        const context = canvas.getContext("2d");

        await pdfPage.render({
          canvas: canvas as unknown as HTMLCanvasElement,
          canvasContext: context as unknown as CanvasRenderingContext2D,
          viewport,
        }).promise;

        result.set(
          page,
          canvas.toBuffer("image/jpeg", JPEG_QUALITY).toString("base64")
        );
      }
    } finally {
      await doc.destroy();
    }
  } catch (err) {
    console.error("renderPagesToJpegBase64:", err);
  }

  return result;
}
