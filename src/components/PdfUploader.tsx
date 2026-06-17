"use client";

import { useCallback, useState } from "react";

type PdfUploaderProps = {
  courseId: string;
  onUploaded?: () => void;
};

export function PdfUploader({ courseId, onUploaded }: PdfUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        setError("Solo file PDF");
        return;
      }

      setUploading(true);
      setError(null);

      const formData = new FormData();
      formData.append("file", file);

      try {
        const res = await fetch(`/api/courses/${courseId}/pdfs`, {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Upload fallito");
        }

        onUploaded?.();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Errore upload");
      } finally {
        setUploading(false);
      }
    },
    [courseId, onUploaded]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) upload(file);
    },
    [upload]
  );

  return (
    <div>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 transition-all duration-200 ${
          dragOver
            ? "border-blue-500 bg-blue-50 scale-[1.01]"
            : "border-zinc-300 bg-zinc-50 hover:border-zinc-400"
        } ${uploading ? "pointer-events-none opacity-60" : ""}`}
      >
        <input
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload(file);
            e.target.value = "";
          }}
        />
        <span className="text-2xl">{uploading ? "⏳" : "📄"}</span>
        <span className="mt-2 text-sm font-medium text-zinc-700">
          {uploading ? "Caricamento in corso..." : "Trascina un PDF o clicca per selezionare"}
        </span>
        <span className="mt-1 text-xs text-zinc-500">
          Il PDF verrà analizzato dall'AI configurata in Impostazioni
        </span>
      </label>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
