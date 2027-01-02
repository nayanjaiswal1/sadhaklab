import type { I18n } from "@/lib/i18n/translate";
import type { CalendarView } from "@/lib/calendar/types";

const MINUTES_PER_SLOT = 15;
export const PX_PER_HOUR = 56;

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

function startOfWeek(date: Date, firstDay: number): Date {
  return addDays(startOfDay(date), -((date.getDay() - firstDay + 7) % 7));
}

function startOfMonth(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), 1);
  return startOfDay(d);
}

export function getMonthGridDays(anchor: Date, firstDay = 0): Date[] {
  const gridStart = startOfWeek(startOfMonth(anchor), firstDay);
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
}

export function getWeekDays(anchor: Date, firstDay = 0): Date[] {
  const weekStart = startOfWeek(anchor, firstDay);
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function rangeForView(view: CalendarView, anchor: Date, firstDay: number): { from: Date; to: Date } {
  switch (view) {
    case "day":
      return { from: startOfDay(anchor), to: endOfDay(anchor) };
    case "week": {
      const days = getWeekDays(anchor, firstDay);
      return { from: startOfDay(days[0]), to: endOfDay(days[6]) };
    }
    case "agenda":
      return { from: startOfDay(anchor), to: endOfDay(addDays(anchor, 30)) };
    case "month":
    default: {
      const days = getMonthGridDays(anchor, firstDay);
      return { from: startOfDay(days[0]), to: endOfDay(days[41]) };
    }
  }
}

export function formatRangeLabel(view: CalendarView, anchor: Date, intlLocale: string | undefined, firstDay: number, t: I18n["t"]): string {
  switch (view) {
    case "day":
      return anchor.toLocaleDateString(intlLocale, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    case "week": {
      const days = getWeekDays(anchor, firstDay);
      const start = days[0];
      const end = days[6];
      return new Intl.DateTimeFormat(intlLocale, { month: "short", day: "numeric", year: "numeric" }).formatRange(start, end);
    }
    case "agenda":
      return t("Next 30 days from {date}", { date: anchor.toLocaleDateString(intlLocale, { month: "short", day: "numeric" }) });
    case "month":
    default:
      return anchor.toLocaleDateString(intlLocale, { month: "long", year: "numeric" });
  }
}

export function stepAnchor(view: CalendarView, anchor: Date, direction: 1 | -1): Date {
  switch (view) {
    case "day":
      return addDays(anchor, direction);
    case "week":
      return addDays(anchor, direction * 7);
    case "agenda":
      return addDays(anchor, direction * 30);
    case "month":
    default:
      return addMonths(anchor, direction);
  }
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

export function toTimeInputValue(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function withTimeOfDay(base: Date, timeValue: string): Date {
  const [hours, minutes] = timeValue.split(":").map(Number);
  const next = new Date(base);
  next.setHours(hours, minutes, 0, 0);
  return next;
}

export function formatTimeLabel(date: Date, intlLocale: string | undefined): string {
  return date.toLocaleTimeString(intlLocale, { hour: "numeric", minute: "2-digit" });
}

export function isoDateParam(date: Date): string {
  return date.toISOString();
}
