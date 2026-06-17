"use client";

import { useCallback, useEffect, useState } from "react";
import { ProgressBar } from "./ProgressBar";
import { Collapsible } from "./Collapsible";

type LessonInfo = {
  title: string;
  summary: string;
};

type LessonItem = {
  id: string;
  title: string;
  summary: string;
  startPage: number;
  endPage: number;
  completed: boolean;
};

type NotesPanelProps = {
  pdfId: string;
  page: number;
  lessons: LessonItem[];
  courseProgress: number;
  pdfProgressPercent: number;
  pdfCurrentPage: number;
  pdfTotalPages: number;
  currentLesson: LessonInfo | null;
};

export function NotesPanel({
  pdfId,
  page,
  lessons,
  courseProgress,
  pdfProgressPercent,
  pdfCurrentPage,
  pdfTotalPages,
  currentLesson,
}: NotesPanelProps) {
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [questioning, setQuestioning] = useState(false);
  const [questions, setQuestions] = useState<string | null>(null);
  const [questionsError, setQuestionsError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/pdfs/${pdfId}/notes/${page}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setContent(data.content ?? "");
      });
    return () => {
      cancelled = true;
    };
  }, [pdfId, page]);

  useEffect(() => {
    setExplanation(null);
    setExplainError(null);
    setQuestions(null);
    setQuestionsError(null);
  }, [pdfId, page]);

  const save = useCallback(async () => {
    setSaving(true);
    setSaved(false);
    try {
      await fetch(`/api/pdfs/${pdfId}/notes/${page}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  }, [pdfId, page, content]);

  const explainSlide = useCallback(async () => {
    setExplaining(true);
    setExplainError(null);
    try {
      const res = await fetch(`/api/pdfs/${pdfId}/explain/${page}`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Spiegazione non disponibile");
      }
      setExplanation(data.explanation);
    } catch (err) {
      setExplainError(err instanceof Error ? err.message : "Errore");
      setExplanation(null);
    } finally {
      setExplaining(false);
    }
  }, [pdfId, page]);

  const suggestQuestions = useCallback(async () => {
    setQuestioning(true);
    setQuestionsError(null);
    try {
      const res = await fetch(`/api/pdfs/${pdfId}/questions/${page}`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Domande non disponibili");
      }
      setQuestions(data.questions);
    } catch (err) {
      setQuestionsError(err instanceof Error ? err.message : "Errore");
      setQuestions(null);
    } finally {
      setQuestioning(false);
    }
  }, [pdfId, page]);

  const appendExplanationToNotes = useCallback(() => {
    if (!explanation) return;
    const block = `\n\n--- Spiegazione AI (pag. ${page}) ---\n${explanation}`;
    setContent((prev) => (prev.trim() ? `${prev.trim()}${block}` : explanation));
  }, [explanation, page]);

  const appendQuestionsToNotes = useCallback(() => {
    if (!questions) return;
    const block = `\n\n--- Possibili domande d'esame (pag. ${page}) ---\n${questions}`;
    setContent((prev) => (prev.trim() ? `${prev.trim()}${block}` : questions));
  }, [questions, page]);

  const completedLessons = lessons.filter((l) => l.completed).length;
  const explanationPreview = explanation?.slice(0, 80);
  const questionsPreview = questions?.slice(0, 80);
  const notesPreview = content.trim().slice(0, 80);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto">
      <Collapsible title="Lezione corrente" defaultOpen>
        <p className="type-content-title text-lg">
          {currentLesson?.title ?? "—"}
        </p>
        {currentLesson && (
          <p className="type-content-body-sm mt-2">{currentLesson.summary}</p>
        )}
      </Collapsible>

      <Collapsible
        title="Spiegazione slide"
        subtitle={explanationPreview ? `${explanationPreview}…` : undefined}
        actions={
          <button
            type="button"
            onClick={explainSlide}
            disabled={explaining || questioning}
            className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {explaining ? "…" : "Groq"}
          </button>
        }
      >
        {explainError && <p className="text-xs text-red-600">{explainError}</p>}
        {explaining && (
          <p className="type-ui-meta animate-pulse">Groq sta analizzando la slide...</p>
        )}
        {explanation ? (
          <>
            <p className="type-content-body-sm whitespace-pre-wrap">{explanation}</p>
            <button
              type="button"
              onClick={appendExplanationToNotes}
              className="type-ui-meta mt-2 hover:text-foreground"
            >
              Aggiungi alle note
            </button>
          </>
        ) : (
          !explaining &&
          !explainError && (
            <p className="type-ui-meta">
              Chiedi a Groq una spiegazione chiara del contenuto di questa pagina.
            </p>
          )
        )}
      </Collapsible>

      <Collapsible
        title="Domande d'esame"
        subtitle={
          questionsPreview
            ? `${questionsPreview}…`
            : "What can be asked in this slide?"
        }
        actions={
          <button
            type="button"
            onClick={suggestQuestions}
            disabled={questioning || explaining}
            className="shrink-0 rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
          >
            {questioning ? "…" : "?"}
          </button>
        }
      >
        {questionsError && <p className="text-xs text-red-600">{questionsError}</p>}
        {questioning && (
          <p className="type-ui-meta animate-pulse">Groq sta preparando le domande...</p>
        )}
        {questions ? (
          <>
            <p className="type-content-body-sm whitespace-pre-wrap">{questions}</p>
            <button
              type="button"
              onClick={appendQuestionsToNotes}
              className="type-ui-meta mt-2 hover:text-foreground"
            >
              Aggiungi alle note
            </button>
          </>
        ) : (
          !questioning &&
          !questionsError && (
            <p className="type-ui-meta">
              Groq propone domande realistiche che un professore potrebbe fare su questa slide.
            </p>
          )
        )}
      </Collapsible>

      <div className="space-y-2">
        <ProgressBar
          percent={pdfProgressPercent}
          label={`PDF (${pdfCurrentPage}/${pdfTotalPages || "…"} pag.)`}
          size="sm"
        />
        <ProgressBar
          percent={
            lessons.length > 0
              ? Math.round((completedLessons / lessons.length) * 100)
              : 0
          }
          label={`Milestone (${completedLessons}/${lessons.length})`}
          size="sm"
        />
        <ProgressBar percent={courseProgress} label="Progresso corso (pagine)" size="sm" />
      </div>

      <Collapsible
        title={`Note — pagina ${page}`}
        subtitle={notesPreview ? `${notesPreview}…` : "Nessuna nota"}
        defaultOpen
        className="flex-1"
      >
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onBlur={save}
          placeholder="Scrivi le tue note..."
          className="type-content-note min-h-[140px] w-full resize-none rounded-lg border border-zinc-300 p-3 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
          >
            {saving ? "Salvataggio..." : "Salva nota"}
          </button>
          {saved && <span className="text-xs text-green-600">Salvato</span>}
        </div>
      </Collapsible>
    </div>
  );
}
