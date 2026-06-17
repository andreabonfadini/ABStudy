"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Document, Page } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { NotesPanel } from "./NotesPanel";
import {
  buildLessonOverridesMap,
  computePdfProgressPercent,
  getCurrentLesson,
  getLessonsWithStatus,
} from "@/lib/progress";
import { configurePdfJsWorker } from "@/lib/pdfjs-client";
import Link from "next/link";

configurePdfJsWorker();

type Lesson = {
  id: string;
  title: string;
  summary: string;
  startPage: number;
  endPage: number;
  order: number;
  completed: boolean;
  completionOverridden: boolean;
};

type PdfReaderProps = {
  pdfId: string;
  initialPage?: number;
};

type PdfMeta = {
  title: string;
  totalPages: number;
  courseId: string;
  courseName: string;
  currentPage: number;
  lessons: Lesson[];
  courseProgress: number;
};

async function fetchPdfObjectUrl(pdfId: string): Promise<string> {
  const fileRes = await fetch(`/api/pdfs/${pdfId}/file`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!fileRes.ok) {
    const err = await fileRes.json().catch(() => null);
    throw new Error(err?.error ?? "Impossibile caricare il file PDF");
  }
  const buffer = await fileRes.arrayBuffer();
  const bytes = new Uint8Array(buffer.slice(0));
  const blob = new Blob([bytes], { type: "application/pdf" });
  return URL.createObjectURL(blob);
}

export function PdfReader({ pdfId, initialPage }: PdfReaderProps) {
  const [meta, setMeta] = useState<PdfMeta | null>(null);
  const [page, setPage] = useState(initialPage ?? 1);
  const [numPages, setNumPages] = useState(0);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pageWidth, setPageWidth] = useState(800);
  const [loading, setLoading] = useState(true);
  const [pdfLoading, setPdfLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const pdfFile = useMemo(
    () => (pdfUrl ? { url: pdfUrl } : null),
    [pdfUrl]
  );

  useEffect(() => {
    const update = () =>
      setPageWidth(Math.min(800, window.innerWidth - (window.innerWidth >= 1024 ? 380 : 80)));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    async function load() {
      setLoading(true);
      setError(null);
      setPdfError(null);
      setPdfUrl(null);
      setPdfLoading(true);

      try {
        const progressRes = await fetch(`/api/pdfs/${pdfId}/progress`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!progressRes.ok) throw new Error("PDF non trovato");
        const data = await progressRes.json();

        if (cancelled) return;

        setMeta({
          title: data.title,
          totalPages: data.totalPages,
          courseId: data.courseId,
          courseName: data.courseName,
          currentPage: data.currentPage,
          lessons: data.lessons,
          courseProgress: data.courseProgress ?? 0,
        });

        const startPage = initialPage ?? data.currentPage ?? 1;
        setPage(startPage);
        setLoading(false);

        objectUrl = await fetchPdfObjectUrl(pdfId);
        if (!cancelled) {
          setPdfUrl(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Errore");
          setLoading(false);
          setPdfLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [pdfId, initialPage]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const updateProgress = useCallback(
    async (newPage: number) => {
      await fetch(`/api/pdfs/${pdfId}/progress`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPage: newPage }),
      });
    },
    [pdfId]
  );

  const goToPage = useCallback(
    (newPage: number) => {
      const clamped = Math.max(1, Math.min(newPage, numPages || meta?.totalPages || 1));
      setPage(clamped);
      updateProgress(clamped);
    },
    [numPages, meta, updateProgress]
  );

  const onDocumentLoad = useCallback(({ numPages: n }: { numPages: number }) => {
    setNumPages(n);
    setPdfLoading(false);
    setPdfError(null);
  }, []);

  const onDocumentLoadError = useCallback((err: Error) => {
    console.error("PDF render error:", err);
    setPdfError(err.message || "Errore nel rendering del PDF");
    setPdfLoading(false);
  }, []);

  const reloadPdf = useCallback(async () => {
    setPdfLoading(true);
    setPdfError(null);
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    try {
      setPdfUrl(await fetchPdfObjectUrl(pdfId));
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Errore");
      setPdfLoading(false);
    }
  }, [pdfId, pdfUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        goToPage(page + 1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        goToPage(page - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, goToPage]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-zinc-500">
        Caricamento...
      </div>
    );
  }

  if (error || !meta) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-2 text-red-600">
        <p>{error ?? "Errore"}</p>
        <Link href="/dashboard" className="text-sm text-blue-600 hover:underline">
          Torna alla dashboard
        </Link>
      </div>
    );
  }

  const total = numPages || meta.totalPages;
  const lessonOverrides = buildLessonOverridesMap(
    meta.lessons
      .filter((l) => l.completionOverridden)
      .map((l) => ({ lessonId: l.id, completed: l.completed }))
  );
  const lessonsWithStatus = getLessonsWithStatus(meta.lessons, page, lessonOverrides);
  const currentLesson = getCurrentLesson(meta.lessons, page, lessonOverrides);
  const pdfProgressPercent = computePdfProgressPercent({
    totalPages: meta.totalPages,
    currentPage: page,
  });

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-zinc-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="min-w-0">
            <Link
              href={`/courses/${meta.courseId}`}
              className="text-xs text-blue-600 hover:underline"
            >
              ← {meta.courseName}
            </Link>
            <h1 className="type-content-heading truncate">{meta.title}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToPage(page - 1)}
              disabled={page <= 1}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40"
            >
              ←
            </button>
            <span className="type-ui-meta">
              Pag. {page} / {total || "…"}
            </span>
            <button
              type="button"
              onClick={() => goToPage(page + 1)}
              disabled={total > 0 && page >= total}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40"
            >
              →
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 p-4 lg:flex-row">
        <div className="flex flex-1 justify-center overflow-auto rounded-xl border border-zinc-200 bg-zinc-100 p-4">
          {pdfFile ? (
            pdfError ? (
              <div className="flex flex-col items-center gap-3 py-20 text-center">
                <p className="text-red-600">{pdfError}</p>
                <button
                  type="button"
                  onClick={reloadPdf}
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-white"
                >
                  Riprova
                </button>
              </div>
            ) : (
              <Document
                file={pdfFile}
                onLoadSuccess={onDocumentLoad}
                onLoadError={onDocumentLoadError}
                loading={
                  <div className="py-20 text-center text-zinc-500">Rendering PDF...</div>
                }
              >
                <Page
                  key={`page-${page}`}
                  pageNumber={page}
                  width={pageWidth}
                  renderTextLayer
                  renderAnnotationLayer
                  loading={
                    <div className="py-20 text-center text-zinc-400">Pagina {page}...</div>
                  }
                  onRenderError={(err) => {
                    console.error("Page render error:", err);
                    setPdfError("Errore nel rendering della pagina");
                  }}
                />
              </Document>
            )
          ) : pdfLoading ? (
            <div className="py-20 text-center text-zinc-500">Caricamento PDF...</div>
          ) : (
            <div className="py-20 text-center text-red-600">PDF non disponibile</div>
          )}
        </div>

        <aside className="w-full rounded-xl border border-zinc-200 bg-white p-4 lg:w-80 lg:shrink-0">
          <NotesPanel
            pdfId={pdfId}
            page={page}
            lessons={lessonsWithStatus}
            courseProgress={meta.courseProgress}
            pdfProgressPercent={pdfProgressPercent}
            pdfCurrentPage={page}
            pdfTotalPages={total}
            currentLesson={currentLesson}
          />
        </aside>
      </div>
    </div>
  );
}
