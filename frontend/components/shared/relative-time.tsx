"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/lib/i18n/context";

const TICK_MS = 30_000;

function subscribe(onTick: () => void) {
  const id = setInterval(onTick, TICK_MS);
  return () => clearInterval(id);
}

const now = () => Math.floor(Date.now() / TICK_MS) * TICK_MS;

function relative(ms: number, locale: string | undefined): string {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
  const minutes = Math.trunc(ms / 60_000);
  if (Math.abs(minutes) < 60) return rtf.format(minutes, "minute");
  const hours = Math.trunc(minutes / 60);
  return Math.abs(hours) < 24 ? rtf.format(hours, "hour") : rtf.format(Math.trunc(hours / 24), "day");
}

export function RelativeTime({ iso }: { iso: string }) {
  const { intlLocale, formatDate } = useI18n();
  const current = useSyncExternalStore(subscribe, now, () => null);
  return (
    <time suppressHydrationWarning dateTime={iso}>
      {current === null ? formatDate(iso) : relative(new Date(iso).getTime() - current, intlLocale)}
    </time>
  );
}
