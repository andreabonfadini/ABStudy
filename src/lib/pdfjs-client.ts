"use client";

import { pdfjs } from "react-pdf";

let configured = false;

export function configurePdfJsWorker() {
  if (configured || typeof window === "undefined") return;
  pdfjs.GlobalWorkerOptions.workerSrc = `/pdf.worker.min.mjs?v=${pdfjs.version}`;
  configured = true;
}
