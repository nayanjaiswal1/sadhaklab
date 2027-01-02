"use client";

import { useI18n } from "@/lib/i18n/context";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

export interface AttentionItem {
  key: string;
  title: React.ReactNode;
  detail?: React.ReactNode;
  href?: string;
  action?: React.ReactNode;
  urgent?: boolean;
}

interface RowTextProps {
  item: AttentionItem;
}

function RowText({ item }: RowTextProps) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className={cn("truncate text-sm font-medium", item.urgent && "text-destructive")}>{item.title}</span>
      {item.detail && <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">{item.detail}</span>}
    </span>
  );
}

interface AttentionListProps {
  items: AttentionItem[];
  empty?: string;
}

export function AttentionList({ items, empty }: AttentionListProps) {
  if (items.length === 0) return empty ? <p className="text-sm text-muted-foreground">{empty}</p> : null;
  return (
    <ul className="flex flex-col divide-y divide-border">
      {items.map((item) => (
        <li key={item.key}>
          {item.href && !item.action ? (
            <Link className="-mx-2 flex min-h-11 items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted" href={item.href}>
              <RowText item={item} />
              <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ) : (
            <div className="flex min-h-11 flex-wrap items-center gap-3 py-1.5">
              <RowText item={item} />
              {item.action}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function LoadFailures({ names }: { names: string[] }) {
  const { t } = useI18n();
  if (names.length === 0) return null;
  return (
    <p className="text-sm text-destructive" role="alert">
      {t("Couldn't load {names}. Reload to try again.", { names: names.join(", ") })}
    </p>
  );
}
