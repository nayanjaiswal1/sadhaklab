"use client";

import { useI18n } from "@/lib/i18n/context";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface FilterPill {
  label: string;
  href: string;
  active: boolean;
}

export function FilterPills({ label, pills }: { label: string; pills: FilterPill[] }) {
  const { text } = useI18n();
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      {pills.map((pill) => (
        <Link
          aria-current={pill.active ? "true" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-md border px-3 text-sm transition-colors lg:min-h-8",
            pill.active
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground",
          )}
          href={pill.href}
          key={pill.label}
          scroll={false}
        >
          {text(pill.label)}
        </Link>
      ))}
    </nav>
  );
}
