import Link from "next/link";
import Image from "next/image";
import { LogoutButton } from "./LogoutButton";

export function AppHeader() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/dashboard" className="flex items-center">
          <Image
            src="/logo.png"
            alt="ABStudy"
            width={140}
            height={40}
            className="h-9 w-auto"
            priority
          />
        </Link>
        <nav className="flex items-center gap-4">
          <Link href="/users" className="type-ui-label hover:text-foreground">
            Utenti
          </Link>
          <Link
            href="/settings"
            className="type-ui-label hover:text-foreground"
          >
            Impostazioni
          </Link>
          <LogoutButton />
        </nav>
      </div>
    </header>
  );
}
