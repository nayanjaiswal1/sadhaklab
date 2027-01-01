import Link from "next/link";
import type { CSSProperties } from "react";

interface ProgressRowProps {
  href: string;
  title: string;
  pct: number;
  note: React.ReactNode;
  detail?: React.ReactNode;
}

export function ProgressRow({ href, title, pct, note, detail }: ProgressRowProps) {
  const external = href.startsWith("http");
  return (
    <li>
      <Link
        className="-mx-2 flex min-h-11 flex-col gap-1 rounded-md px-2 py-2 hover:bg-muted"
        href={href}
        rel={external ? "noopener noreferrer" : undefined}
        target={external ? "_blank" : undefined}
      >
        <span className="truncate text-sm font-medium">{title}</span>
        <span className="flex items-center gap-3">
          <span aria-hidden className="progress-track block h-1.5 max-w-40 flex-1">
            <span className="progress-fill block" style={{ "--progress": `${pct}%` } as CSSProperties} />
          </span>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{note}</span>
        </span>
        {detail && <span className="truncate text-xs text-muted-foreground">{detail}</span>}
      </Link>
    </li>
  );
}
