"use client";

import { useEffect, useState } from "react";

type Profile = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  hasPassword: boolean;
  createdAt: string;
  ownedCourses: number;
  sharedCourses: number;
};

type SearchedUser = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
};

export function UsersClient() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SearchedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/users/me")
      .then((r) => r.json())
      .then((data: Profile) => {
        setProfile(data);
        setName(data.name ?? "");
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (search.trim().length < 3) {
      setResults([]);
      return;
    }

    const timeout = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/users?email=${encodeURIComponent(search.trim())}`
        );
        const data = await res.json();
        if (res.ok) setResults(data);
        else setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timeout);
  }, [search]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const body: { name?: string; password?: string } = {};
      if (name.trim()) body.name = name.trim();
      if (password) body.password = password;

      const res = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Salvataggio fallito");

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              name: data.name,
              hasPassword: data.hasPassword,
            }
          : prev
      );
      setPassword("");
      setMessage("Profilo aggiornato");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-zinc-500">Caricamento...</p>;
  }

  if (!profile) {
    return <p className="text-red-600">Profilo non trovato</p>;
  }

  return (
    <div className="space-y-10">
      <section className="rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="type-ui-heading">Il tuo account</h2>
        <div className="mt-4 flex items-start gap-4">
          {profile.image ? (
            <img
              src={profile.image}
              alt=""
              className="h-14 w-14 rounded-full border border-zinc-200"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100 text-lg font-medium text-zinc-500">
              {(profile.name ?? profile.email).charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <p className="type-content-heading">{profile.name ?? "Senza nome"}</p>
            <p className="type-ui-meta">{profile.email}</p>
            <p className="type-ui-meta mt-1">
              {profile.ownedCourses} corsi creati · {profile.sharedCourses} condivisi
              con te
            </p>
          </div>
        </div>

        <form onSubmit={saveProfile} className="mt-6 space-y-4">
          <div>
            <label htmlFor="name" className="type-ui-label">
              Nome visualizzato
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full max-w-md rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="password" className="type-ui-label">
              {profile.hasPassword ? "Nuova password" : "Imposta password"}
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              placeholder={
                profile.hasPassword
                  ? "Lascia vuoto per non cambiare"
                  : "Minimo 6 caratteri"
              }
              className="mt-1 w-full max-w-md rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            {!profile.hasPassword && (
              <p className="mt-1 text-xs text-zinc-500">
                Hai effettuato l&apos;accesso con Google. Imposta una password per
                poter accedere anche con email.
              </p>
            )}
          </div>
          {message && <p className="text-sm text-green-600">{message}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Salvataggio..." : "Salva modifiche"}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="type-ui-heading">Cerca utenti</h2>
        <p className="type-ui-meta mt-1">
          Trova altri studenti per condividere i corsi. L&apos;utente deve essere
          già registrato su ABStudy.
        </p>
        <input
          type="email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cerca per email..."
          className="mt-4 w-full max-w-md rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        {searching && (
          <p className="mt-2 text-sm text-zinc-500">Ricerca...</p>
        )}
        {results.length > 0 && (
          <ul className="mt-4 divide-y divide-zinc-100 rounded-lg border border-zinc-100">
            {results.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-4 py-3">
                {u.image ? (
                  <img src={u.image} alt="" className="h-8 w-8 rounded-full" />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-xs font-medium">
                    {(u.name ?? u.email).charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium">{u.name ?? u.email}</p>
                  <p className="text-xs text-zinc-500">{u.email}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {search.trim().length >= 3 && !searching && results.length === 0 && (
          <p className="mt-2 text-sm text-zinc-500">Nessun utente trovato.</p>
        )}
      </section>
    </div>
  );
}
