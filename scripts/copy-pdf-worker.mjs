import { copyFileSync, existsSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const candidates = [
  join(
    root,
    "node_modules/react-pdf/node_modules/pdfjs-dist/build/pdf.worker.min.mjs"
  ),
  join(root, "node_modules/pdfjs-dist/build/pdf.worker.min.mjs"),
];

const src = candidates.find((p) => existsSync(p));
if (!src) {
  console.warn("[copy-pdf-worker] pdf.worker.min.mjs non trovato, skip");
  process.exit(0);
}

const dest = join(root, "public/pdf.worker.min.mjs");
copyFileSync(src, dest);
console.log("[copy-pdf-worker] copiato in public/pdf.worker.min.mjs");
