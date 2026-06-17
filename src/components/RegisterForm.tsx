"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction, type AuthFormState } from "@/lib/auth-actions";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

export function RegisterForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    registerAction,
    null
  );

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="email" className="type-ui-label">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </div>
      <div>
        <label htmlFor="password" className="type-ui-label">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        <p className="mt-1 text-xs text-zinc-500">Minimo 6 caratteri</p>
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {pending ? "Registrazione..." : "Registrati"}
      </button>
      <p className="text-center text-sm text-zinc-500">
        Hai già un account?{" "}
        <Link href="/login" className="text-blue-600 hover:underline">
          Accedi
        </Link>
      </p>
      <GoogleSignInButton label="Registrati con Google" />
    </form>
  );
}
