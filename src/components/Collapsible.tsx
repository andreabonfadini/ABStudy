"use client";

import { useState, type ReactNode } from "react";

type CollapsibleProps = {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function Collapsible({
  title,
  subtitle,
  defaultOpen = false,
  actions,
  children,
  className = "",
}: CollapsibleProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={`rounded-lg border border-zinc-200 bg-zinc-50 ${className}`}>
      <div className="flex items-start gap-2 p-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-start gap-2 text-left"
          aria-expanded={open}
        >
          <span className="type-ui-meta mt-0.5 shrink-0">{open ? "▼" : "▶"}</span>
          <span className="min-w-0">
            <span className="type-ui-label block">{title}</span>
            {subtitle && !open && (
              <span className="type-ui-meta mt-0.5 line-clamp-1 block">{subtitle}</span>
            )}
          </span>
        </button>
        {actions && (
          <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
            {actions}
          </div>
        )}
      </div>
      {open && <div className="border-t border-zinc-200 px-3 pb-3 pt-2">{children}</div>}
    </div>
  );
}
