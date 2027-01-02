import type { I18n } from "@/lib/i18n/translate";

type DateFormats = Pick<I18n, "formatDate" | "formatTime">;

export function formatSessionRange(startsAt: string, endsAt: string, { formatDate, formatTime }: DateFormats, dateStyle: "medium" | "full" = "medium"): string {
  return `${formatDate(startsAt, { dateStyle })} · ${formatTime(startsAt)} – ${formatTime(endsAt)}`;
}

export function formatSessionDateTile(startsAt: string, { formatDate }: DateFormats): { month: string; day: string; weekday: string } {
  return {
    month: formatDate(startsAt, { month: "short" }),
    day: formatDate(startsAt, { day: "numeric" }),
    weekday: formatDate(startsAt, { weekday: "short" }),
  };
}

export function formatSessionTimeSpan(startsAt: string, endsAt: string, { formatTime }: DateFormats): string {
  const minutes = Math.max(0, Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60000));
  return `${formatTime(startsAt)} – ${formatTime(endsAt)} · ${minutes} min`;
}
