"use client";

import { useState } from "react";

type Share = {
  userId: string;
  email: string;
  name: string | null;
  sharedAt: string;
};

export function CourseSharePanel({
  courseId,
  shares,
  onUpdated,
}: {
  courseId: string;
  shares: Share[];
  onUpdated: () => void;
}) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function shareCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${courseId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Condivisione fallita");
      setEmail("");
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore");
    } finally {
      setLoading(false);
    }
  }

  async function removeShare(userId: string) {
    setRemovingId(userId);
    setError(null);
    try {
      const res = await fetch(`/api/courses/${courseId}/shares/${userId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Rimozione fallita");
      }
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5">
      <h2 className="type-ui-heading">Condividi corso</h2>
      <p className="type-ui-meta mt-1">
        Gli utenti invitati vedranno tutto il corso: PDF, lezioni, lettore e
        potranno avere note e progresso propri.
      </p>

      <form onSubmit={shareCourse} className="mt-4 flex flex-wrap gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email dell'utente"
          required
          className="min-w-[220px] flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "..." : "Condividi"}
        </button>
      </form>

      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

      {shares.length > 0 && (
        <ul className="mt-4 divide-y divide-zinc-100 rounded-lg border border-zinc-100">
          {shares.map((share) => (
            <li
              key={share.userId}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="text-sm font-medium">
                  {share.name ?? share.email}
                </p>
                <p className="text-xs text-zinc-500">{share.email}</p>
              </div>
              <button
                type="button"
                onClick={() => removeShare(share.userId)}
                disabled={removingId === share.userId}
                className="text-xs text-red-600 hover:underline disabled:opacity-50"
              >
                {removingId === share.userId ? "..." : "Rimuovi"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
