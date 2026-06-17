import Link from "next/link";
import { ProgressBar } from "./ProgressBar";

type CourseCardProps = {
  id: string;
  name: string;
  pdfCount: number;
  role: "owner" | "shared";
  owner: { email: string; name: string | null } | null;
  progress: { completed: number; total: number; percent: number };
};

export function CourseCard({
  id,
  name,
  pdfCount,
  role,
  owner,
  progress,
}: CourseCardProps) {
  return (
    <Link
      href={`/courses/${id}`}
      className="block rounded-xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="type-content-heading">{name}</h2>
        {role === "shared" && (
          <span className="shrink-0 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700">
            Condiviso
          </span>
        )}
      </div>
      {role === "shared" && owner && (
        <p className="type-ui-meta mt-1">di {owner.name ?? owner.email}</p>
      )}
      <p className="type-ui-meta mt-1.5">
        {pdfCount} PDF · {progress.completed}/{progress.total} pagine
      </p>
      <div className="mt-4">
        <ProgressBar percent={progress.percent} label="Progresso" size="sm" />
      </div>
    </Link>
  );
}
