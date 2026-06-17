"use client";

import { useEffect, useState } from "react";
import { CourseCard } from "@/components/CourseCard";

type Course = {
  id: string;
  name: string;
  pdfCount: number;
  role: "owner" | "shared";
  owner: { email: string; name: string | null } | null;
  progress: { completed: number; total: number; percent: number };
};

export function NewCourseForm({ onCreated }: { onCreated?: () => void }) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (res.ok) {
        setName("");
        setOpen(false);
        onCreated?.();
      }
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-xl border-2 border-dashed border-zinc-300 px-6 py-3 text-sm font-medium text-zinc-600 hover:border-blue-400 hover:text-blue-600"
      >
        + Nuovo corso
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nome del corso"
        className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        autoFocus
      />
      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        Crea
      </button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
      >
        Annulla
      </button>
    </form>
  );
}

export function DashboardClient() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCourses = () => {
    fetch("/api/courses", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) {
          const text = await r.text();
          throw new Error(text || `Errore ${r.status}`);
        }
        const data = await r.json();
        setCourses(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        console.error("fetchCourses:", err);
        setCourses([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  if (loading) {
    return <p className="text-zinc-500">Caricamento corsi...</p>;
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="type-ui-title">I tuoi corsi</h1>
        <NewCourseForm onCreated={fetchCourses} />
      </div>

      {courses.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-12 text-center">
          <p className="text-zinc-600">Nessun corso ancora.</p>
          <p className="mt-1 text-sm text-zinc-500">
            Crea un corso e carica le slide in PDF.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <CourseCard key={course.id} {...course} />
          ))}
        </div>
      )}
    </div>
  );
}

