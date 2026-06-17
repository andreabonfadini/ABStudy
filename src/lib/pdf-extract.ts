import { readFile } from "fs/promises";

export type PageText = { page: number; text: string };

export async function extractTextPerPage(
  filePath: string
): Promise<{ totalPages: number; pages: PageText[] }> {
  const buffer = await readFile(filePath);
  const data = new Uint8Array(buffer);

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;

  const pages: PageText[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .trim();
    pages.push({ page: i, text });
  }

  return { totalPages: doc.numPages, pages };
}

export async function extractTextFromPage(
  filePath: string,
  pageNumber: number
): Promise<{ page: number; text: string; totalPages: number }> {
  const buffer = await readFile(filePath);
  const data = new Uint8Array(buffer);

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;

  const page = Math.max(1, Math.min(pageNumber, doc.numPages));
  const pdfPage = await doc.getPage(page);
  const content = await pdfPage.getTextContent();
  const text = content.items
    .map((item) => ("str" in item ? item.str : ""))
    .join(" ")
    .trim();

  return { page, text, totalPages: doc.numPages };
}
