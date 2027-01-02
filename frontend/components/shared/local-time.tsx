"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "@/lib/i18n/context";

const subscribeNever = () => () => {};

interface LocalTimeProps {
  iso: string;
  dateOnly?: boolean;
  className?: string;
}

export function LocalTime({ iso, dateOnly = false, className }: LocalTimeProps) {
  const { formatDate, formatDateTime, timeZone } = useI18n();
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const zone = timeZone ?? (hydrated ? undefined : "UTC");
  return (
    <time suppressHydrationWarning className={className} dateTime={iso}>
      {dateOnly ? formatDate(iso, { dateStyle: "medium", timeZone: zone }) : formatDateTime(iso, { dateStyle: "medium", timeStyle: "short", timeZone: zone })}
    </time>
  );
}
