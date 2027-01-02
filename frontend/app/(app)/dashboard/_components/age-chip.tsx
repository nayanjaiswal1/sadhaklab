"use client";

import { useI18n } from "@/lib/i18n/context";
import { Clock } from "lucide-react";

import { cn } from "@/lib/utils";

const DAY_MS = 24 * 60 * 60 * 1000;

const TONE_CLASS = {
  fresh: "bg-muted text-muted-foreground",
  aging: "bg-warning/10 text-warning",
  overdue: "bg-destructive/10 text-destructive",
} as const;

function tone(iso: string): keyof typeof TONE_CLASS {
  const days = (Date.now() - new Date(iso).getTime()) / DAY_MS;
  if (days < 1) return "fresh";
  return days < 3 ? "aging" : "overdue";
}

interface AgeChipProps {
  since: string;
}

export function AgeChip({ since }: AgeChipProps) {
  const { t, formatDateTime, formatRelative } = useI18n();
  const age = tone(since);
  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium tabular-nums", TONE_CLASS[age])}
      title={formatDateTime(since, { dateStyle: "medium", timeStyle: "short" })}
    >
      <Clock aria-hidden className="h-3 w-3" />
      {formatRelative(since)}
      {age === "overdue" && <span className="sr-only">{t("Overdue")}</span>}
    </span>
  );
}
