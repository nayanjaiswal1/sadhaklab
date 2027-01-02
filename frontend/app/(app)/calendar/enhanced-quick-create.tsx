"use client";

import { useI18n } from "@/lib/i18n/context";
import * as React from "react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Input } from "@nayanjaiswal1/kit/ui/input";
import { Textarea } from "@nayanjaiswal1/kit/ui/textarea";
import { TimeBlockPresets } from "@/app/(app)/calendar/time-block-presets";
import { SegmentedControl } from "@/app/(app)/calendar/segmented-control";
import { toTimeInputValue, withTimeOfDay } from "@/app/(app)/calendar/calendar-math";
import { Clock, AlertCircle, CheckCircle2, Zap } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@nayanjaiswal1/kit/ui/select";
import { CALENDAR_PRIORITY_OPTIONS } from "@/lib/calendar/types";
import type { CalendarEventPriority } from "@/lib/calendar/types";
import type { I18n } from "@/lib/i18n/translate";
import { DateInput } from "@/components/shared/date-input";

export interface EnhancedQuickCreateProps {
  defaultStart: Date;
  defaultEnd: Date;
  onCreate: (
    title: string,
    start: Date,
    end: Date,
    isTask: boolean,
    notes?: string,
    priority?: CalendarEventPriority,
    guests?: string[],
  ) => void;
  onCancel: () => void;
}

const ENTRY_TYPE_OPTIONS = [
  { label: "Event", value: "event", icon: Zap },
  { label: "Task", value: "task", icon: CheckCircle2 },
] as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toDateInputValue(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function fromDateInputValue(value: string): Date | null {
  const [y, m, d] = value.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}

function addMinutesToDate(date: Date, minutes: number): Date {
  const result = new Date(date);
  result.setMinutes(result.getMinutes() + minutes);
  return result;
}

function calculateDurationMinutes(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60));
}

function formatDuration(minutes: number, formatNumber: I18n["formatNumber"]): string {
  const unit = (value: number, name: "hour" | "minute") => formatNumber(value, { style: "unit", unit: name, unitDisplay: "narrow" });
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return [hours > 0 && unit(hours, "hour"), (mins > 0 || hours === 0) && unit(mins, "minute")].filter(Boolean).join(" ");
}

export function EnhancedQuickCreate({ defaultStart, defaultEnd, onCreate, onCancel }: EnhancedQuickCreateProps) {
  const { formatNumber, t, text } = useI18n();
  const uid = React.useId();
  const [title, setTitle] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [isTask, setIsTask] = React.useState(false);
  const [priority, setPriority] = React.useState<CalendarEventPriority>("medium");
  const [startTime, setStartTime] = React.useState(toTimeInputValue(defaultStart));
  const [endTime, setEndTime] = React.useState(toTimeInputValue(defaultEnd));
  const [date, setDate] = React.useState(toDateInputValue(defaultStart));
  const [guests, setGuests] = React.useState("");

  const day = fromDateInputValue(date) ?? defaultStart;
  const calculatedStart = withTimeOfDay(day, startTime);
  const calculatedEnd = withTimeOfDay(day, endTime);
  const guestList = guests.split(/[\s,;]+/).map((g) => g.trim()).filter(Boolean);
  const badGuest = guestList.find((g) => !EMAIL.test(g));
  const durationMinutes = calculateDurationMinutes(calculatedStart, calculatedEnd);
  const durationText = formatDuration(durationMinutes, formatNumber);

  function handlePresetSelect(minutes: number) {
    const newEnd = addMinutesToDate(calculatedStart, minutes);
    setEndTime(toTimeInputValue(newEnd));
  }

  function submit() {
    if (!title.trim()) return;
    onCreate(
      title.trim(),
      calculatedStart,
      isTask ? calculatedStart : calculatedEnd,
      isTask,
      notes.trim() || undefined,
      isTask ? priority : undefined,
      isTask ? [] : guestList,
    );
  }

  const isValidDuration = durationMinutes > 0;

  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4">
        <h2 className="subsection-title">{isTask ? t("New task") : t("New event")}</h2>
        <div className="space-y-2">
          <div className="text-xs font-medium text-muted-foreground">{t("Type")}</div>
          <SegmentedControl
            label={t("Event or task")}
            options={ENTRY_TYPE_OPTIONS.map((o) => ({ ...o, label: text(o.label) }))}
            value={isTask ? "task" : "event"}
            onChange={(v) => setIsTask(v === "task")}
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-muted-foreground" htmlFor={`${uid}-title`}>
            {isTask ? t("Task title") : t("Event title")}
          </label>
          <Input
            className="text-sm"
            id={`${uid}-title`}
            placeholder={isTask ? t("Study JavaScript…") : t("Team meeting…")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground" htmlFor={`${uid}-date`}>{t("Date")}</label>
          <DateInput className="text-sm" id={`${uid}-date`} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        {!isTask && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground" htmlFor={`${uid}-start`}>{t("Start time")}</label>
                <Input
                  className="text-sm"
                  id={`${uid}-start`}
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground" htmlFor={`${uid}-end`}>{t("End time")}</label>
                <Input
                  className="text-sm"
                  id={`${uid}-end`}
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>

            <div className="flex-between rounded-md bg-muted/50 px-3 py-2">
              <div className="flex items-center gap-2">
                <Clock aria-hidden className="h-4 w-4 text-muted-foreground" />
                {isValidDuration && <span className="text-sm font-medium">{durationText}</span>}
              </div>
              {!isValidDuration && (
                <div className="flex items-center gap-1 text-xs text-destructive">
                  <AlertCircle aria-hidden className="h-3.5 w-3.5" />
                  {t("End must be after start")}
                </div>
              )}
            </div>

            <TimeBlockPresets onSelect={handlePresetSelect} />
          </div>
        )}

        {isTask && (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground" htmlFor={`${uid}-due`}>{t("Due time")}</label>
              <Input
                className="text-sm"
                id={`${uid}-due`}
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground" htmlFor={`${uid}-priority`}>{t("Priority")}</label>
              <Select value={priority} onValueChange={(v) => setPriority(v as CalendarEventPriority)}>
                <SelectTrigger aria-label={t("Task priority")} className="text-sm" id={`${uid}-priority`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CALENDAR_PRIORITY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {text(opt.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {!isTask && (
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor={`${uid}-guests`}>{t("Guests (optional)")}</label>
            <Input
              aria-describedby={`${uid}-guests-hint`}
              aria-invalid={badGuest ? true : undefined}
              className="text-sm"
              id={`${uid}-guests`}
              placeholder="name@example.com, …"
              type="text"
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
            />
            <p className={badGuest ? "text-xs text-destructive" : "text-xs text-muted-foreground"} id={`${uid}-guests-hint`}>
              {badGuest ? t("{email} isn't a valid email.", { email: badGuest }) : t("Separate emails with commas. They can view the event.")}
            </p>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground" htmlFor={`${uid}-notes`}>{t("Notes (optional)")}</label>
          <Textarea
            className="min-h-20 resize-none text-sm"
            id={`${uid}-notes`}
            placeholder={t("Add context, links, or details…")}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

      </div>
      <div className="flex shrink-0 justify-end gap-2 border-t border-border p-3">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("Cancel")}
        </Button>
        <Button disabled={!title.trim() || !isValidDuration || (!isTask && Boolean(badGuest))} type="button" onClick={submit}>
          {isTask ? t("Create task") : t("Create event")}
        </Button>
      </div>
    </div>
  );
}
