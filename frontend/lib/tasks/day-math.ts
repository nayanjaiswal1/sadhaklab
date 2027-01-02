// eslint-boundaries families.

export const MINUTES_PER_SLOT = 15;
export const PX_PER_HOUR = 56;

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function snapMinutes(minutes: number, step = MINUTES_PER_SLOT): number {
  return Math.max(0, Math.round(minutes / step) * step);
}

export function minutesSinceMidnight(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function dateAtMinutes(dayStart: Date, minutes: number): Date {
  const d = startOfDay(dayStart);
  d.setMinutes(minutes);
  return d;
}

export function formatTimeLabel(date: Date, intlLocale: string | undefined): string {
  return date.toLocaleTimeString(intlLocale, { hour: "numeric", minute: "2-digit" });
}

export function dayTitle(date: string, intlLocale: string | undefined): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(intlLocale, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
}

export function isoDateParam(date: Date): string {
  const d = startOfDay(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
