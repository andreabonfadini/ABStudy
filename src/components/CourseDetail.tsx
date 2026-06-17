"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PdfUploader } from "@/components/PdfUploader";
import { ProgressBar } from "@/components/ProgressBar";
import { Collapsible } from "@/components/Collapsible";
import { CourseSharePanel } from "@/components/CourseSharePanel";

type Lesson = {
  id: string;
  title: string;
  summary: string;
  startPage: number;
  endPage: number;
  completed: boolean;
  completionOverridden: boolean;
};

type Pdf = {
  id: string;
  title: string;
  totalPages: number;
  status: "processing" | "ready" | "error";
  errorMsg: string | null;
  currentPage: number;
  completed: boolean;
  lessons: Lesson[];
};

type CourseDetail = {
  id: string;
  name: string;
  role: "owner" | "shared";
  owner: { email: string; name: string | null } | null;
  shares: Array<{
    userId: string;
    email: string;
    name: string | null;
    sharedAt: string;
  }>;
  progress: { completed: number; total: number; percent: number };
  pdfs: Pdf[];
};

export function CourseDetailClient({ courseId }: { courseId: string }) {
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingLessonId, setUpdatingLessonId] = useState<string | null>(null);

  const fetchCourse = useCallback(async () => {
    const res = await fetch(`/api/courses/${courseId}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setCourse(data);
    }
    setLoading(false);
  }, [courseId]);

  useEffect(() => {
    fetchCourse();
  }, [fetchCourse]);

  useEffect(() => {
    const hasProcessing = course?.pdfs.some((p) => p.status === "processing");
    if (!hasProcessing) return;

    const interval = setInterval(fetchCourse, 2500);
    return () => clearInterval(interval);
  }, [course, fetchCourse]);

  async function deletePdf(pdfId: string, title: string) {
    if (!confirm(`Rimuovere "${title}" e tutte le lezioni associate?`)) return;

    setDeletingId(pdfId);
    try {
      const res = await fetch(`/api/pdfs/${pdfId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Eliminazione fallita");
      await fetchCourse();
    } catch {
      alert("Impossibile rimuovere il PDF");
    } finally {
      setDeletingId(null);
    }
  }

  async function setLessonCompletion(
    lessonId: string,
    completed: boolean | null
  ) {
    setUpdatingLessonId(lessonId);
    try {
      const res = await fetch(`/api/lessons/${lessonId}/completion`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      });
      if (!res.ok) throw new Error("Aggiornamento fallito");
      await fetchCourse();
    } catch {
      alert("Impossibile aggiornare lo stato della milestone");
    } finally {
      setUpdatingLessonId(null);
    }
  }

  if (loading) {
    return <p className="text-zinc-500 animate-pulse">Caricamento...</p>;
  }

  if (!course) {
    return <p className="text-red-600">Corso non trovato</p>;
  }

  return (
    <div>
      <Link href="/dashboard" className="text-sm text-blue-600 hover:underline">
        ← Dashboard
      </Link>
      <h1 className="type-content-display mt-2">{course.name}</h1>
      {course.role === "shared" && course.owner && (
        <p className="type-ui-meta mt-1">
          Condiviso da {course.owner.name ?? course.owner.email}
        </p>
      )}

      <div className="mt-4 max-w-md transition-all duration-500">
        <ProgressBar
          percent={course.progress.percent}
          label={`${course.progress.completed}/${course.progress.total} pagine lette`}
        />
      </div>

      {course.role === "owner" && (
        <div className="mt-8">
          <CourseSharePanel
            courseId={courseId}
            shares={course.shares}
            onUpdated={fetchCourse}
          />
        </div>
      )}

      {course.role === "owner" && (
        <div className="mt-8">
          <h2 className="type-ui-heading mb-3">Carica slide</h2>
          <PdfUploader courseId={courseId} onUploaded={fetchCourse} />
        </div>
      )}

      <div className="mt-10">
        <h2 className="type-ui-heading mb-4">Materiali e lezioni</h2>

        {course.pdfs.length === 0 ? (
          <p className="text-sm text-zinc-500">Nessun PDF caricato.</p>
        ) : (
          <div className="space-y-6">
            {course.pdfs.map((pdf) => (
              <div
                key={pdf.id}
                className="rounded-xl border border-zinc-200 bg-white p-5 transition-all duration-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="type-content-heading">{pdf.title}</h3>
                    <p className="type-ui-meta mt-0.5">
                      {pdf.totalPages > 0
                        ? `${pdf.currentPage}/${pdf.totalPages} pagine lette`
                        : "Elaborazione..."}
                      {pdf.completed && " · Completato"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={pdf.status} />
                    {course.role === "owner" && (
                      <button
                        type="button"
                        onClick={() => deletePdf(pdf.id, pdf.title)}
                        disabled={deletingId === pdf.id}
                        className="rounded-lg border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
                        title="Rimuovi PDF"
                      >
                        {deletingId === pdf.id ? "..." : "Rimuovi"}
                      </button>
                    )}
                  </div>
                </div>

                {pdf.status === "error" && pdf.errorMsg && (
                  <p className="mt-2 text-sm text-red-600">{pdf.errorMsg}</p>
                )}

                {pdf.status === "ready" && pdf.errorMsg && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    {pdf.errorMsg}
                  </p>
                )}

                {(pdf.status === "ready" || pdf.status === "processing") && (
                  <>
                    <div className="mt-3 flex gap-2">
                      <Link
                        href={`/reader/${pdf.id}`}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
                      >
                        {pdf.currentPage > 1
                          ? `Riprendi da pag. ${pdf.currentPage}`
                          : "Apri lettore"}
                      </Link>
                    </div>

                    {pdf.status === "ready" && pdf.lessons.length > 0 && (
                      <Collapsible
                        className="mt-4 bg-white"
                        title={`Milestone (${pdf.lessons.length})`}
                        subtitle={`${pdf.lessons.filter((l) => l.completed).length} completate`}
                      >
                        <ul className="space-y-2">
                          {pdf.lessons.map((lesson) => (
                            <li
                              key={lesson.id}
                              className="flex items-start gap-3 rounded-lg border border-zinc-100 p-3 transition-colors hover:border-zinc-200"
                            >
                              <span
                                className={`mt-0.5 h-2 w-2 shrink-0 rounded-full transition-colors ${
                                  lesson.completed ? "bg-green-500" : "bg-zinc-300"
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <Link
                                  href={`/reader/${pdf.id}?page=${lesson.startPage}`}
                                  className="type-content-title text-lg hover:text-blue-600"
                                >
                                  {lesson.title}
                                </Link>
                                <p className="type-ui-meta mt-1">
                                  Pagine {lesson.startPage}–{lesson.endPage}
                                </p>
                                <p className="type-content-body-sm mt-2">
                                  {lesson.summary}
                                </p>
                              </div>
                              <div className="flex shrink-0 flex-col items-end gap-1">
                                {lesson.completed && (
                                  <span className="text-xs text-green-600">
                                    Completata
                                  </span>
                                )}
                                {lesson.completed ? (
                                  <button
                                    type="button"
                                    disabled={updatingLessonId === lesson.id}
                                    onClick={() =>
                                      setLessonCompletion(lesson.id, false)
                                    }
                                    className="text-xs text-zinc-500 hover:text-foreground disabled:opacity-50"
                                  >
                                    Non completata
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={updatingLessonId === lesson.id}
                                    onClick={() =>
                                      setLessonCompletion(lesson.id, true)
                                    }
                                    className="text-xs text-blue-600 hover:underline disabled:opacity-50"
                                  >
                                    Segna completata
                                  </button>
                                )}
                                {lesson.completionOverridden && (
                                  <button
                                    type="button"
                                    disabled={updatingLessonId === lesson.id}
                                    onClick={() =>
                                      setLessonCompletion(lesson.id, null)
                                    }
                                    className="text-xs text-zinc-400 hover:text-zinc-600 disabled:opacity-50"
                                  >
                                    Automatico
                                  </button>
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </Collapsible>
                    )}
                  </>
                )}

                {pdf.status === "processing" && (
                  <div className="mt-3 flex items-center gap-2 text-sm text-zinc-500">
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-zinc-300 border-t-blue-600" />
                    Analisi lezioni in corso...
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: Pdf["status"] }) {
  const styles = {
    processing: "bg-yellow-100 text-yellow-800",
    ready: "bg-green-100 text-green-800",
    error: "bg-red-100 text-red-800",
  };
  const labels = {
    processing: "Elaborazione",
    ready: "Pronto",
    error: "Errore",
  };

  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}>
      {labels[status]}
    </span>
  );
}
