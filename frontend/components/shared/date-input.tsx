"use client";

import { firstWeekday } from "@/lib/i18n/region";
import { toWall } from "@/lib/i18n/zoned";
import { useI18n } from "@/lib/i18n/context";
import { useEffect, useRef, useState, type ComponentProps, type Ref } from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@nayanjaiswal1/kit/ui/form";
import { Input } from "@nayanjaiswal1/kit/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@nayanjaiswal1/kit/ui/popover";
import { getMonthGridDays, isSameDay } from "@/app/(app)/calendar/calendar-math";
import { cn } from "@/lib/utils";

const DEFAULT_TIME = "09:00";
const MONTH_STEPS = [
  { by: -12, label: "Previous year", Icon: ChevronsLeft },
  { by: -1, label: "Previous month", Icon: ChevronLeft },
  { by: 1, label: "Next month", Icon: ChevronRight },
  { by: 12, label: "Next year", Icon: ChevronsRight },
];

const pad = (n: number) => String(n).padStart(2, "0");
const toDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// A bare "YYYY-MM-DD" parses as UTC and shows the previous day west of Greenwich.
const parseLocal = (value: string) => (value ? new Date(value.length === 10 ? `${value}T00:00` : value) : null);

interface DayGridProps {
  /** "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm"; "" when unset. */
  value: string;
  min?: string;
  max?: string;
  onPick: (day: string) => void;
}

export function DayGrid({ value, min, max, onPick }: DayGridProps) {
  const { formatDate, intlLocale, timeZone } = useI18n();
  const selected = parseLocal(value);
  const today = toWall(new Date(), timeZone);
  const [month, setMonth] = useState(() => selected ?? parseLocal(min ?? "") ?? today);
  const gridDays = getMonthGridDays(month, firstWeekday(intlLocale));
  const [back, previous, next, forward] = MONTH_STEPS.map(({ by, label, Icon }) => (
    <Button aria-label={label} key={label} size="sm" type="button" variant="ghost" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))}>
      <Icon aria-hidden className="h-4 w-4" />
    </Button>
  ));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex">
          {back}
          {previous}
        </div>
        <p aria-live="polite" className="text-sm font-medium">
          {formatDate(month, { month: "long", year: "numeric", timeZone: undefined })}
        </p>
        <div className="flex">
          {next}
          {forward}
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {gridDays.slice(0, 7).map((d) => formatDate(d, { weekday: "short", timeZone: undefined })).map((day) => (
          <span aria-hidden className="text-xs text-muted-foreground" key={day}>
            {day}
          </span>
        ))}
        {gridDays.map((day) => {
          const key = toDay(day);
          const isSelected = selected !== null && isSameDay(day, selected);
          return (
            <Button
              aria-label={formatDate(day, { dateStyle: "full", timeZone: undefined })}
              aria-pressed={isSelected}
              className={cn(
                "h-8 rounded-md text-sm hover:bg-muted disabled:pointer-events-none disabled:opacity-30",
                day.getMonth() !== month.getMonth() && "text-muted-foreground opacity-50",
                isSameDay(day, today) && "font-semibold text-primary",
                isSelected && "bg-primary text-primary-foreground hover:bg-primary",
              )}
              disabled={Boolean((min && key < min.slice(0, 10)) || (max && key > max.slice(0, 10)))}
              key={key}
              type="button"
              variant="unstyled"
              onClick={() => onPick(key)}
            >
              {day.getDate()}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

type ButtonProps = ComponentProps<typeof Button>;

interface DateInputProps extends Omit<ButtonProps, "type" | "value" | "defaultValue" | "onChange" | "onBlur" | "name" | "ref"> {
  type?: "date" | "datetime-local";
  value?: string;
  defaultValue?: string;
  /** Shaped like an input change event, so it drops into `{...field}` and `e.target.value` handlers. */
  onChange?: (event: { target: { value: string; name?: string } }) => void;
  onBlur?: () => void;
  name?: string;
  min?: string;
  max?: string;
  placeholder?: string;
  ref?: Ref<HTMLButtonElement>;
}

/** Replaces `<input type="date|datetime-local">`, keeping the same value format. */
export function DateInput({
  type = "date",
  value,
  defaultValue = "",
  onChange,
  onBlur,
  name,
  min,
  max,
  placeholder,
  disabled,
  className,
  ...buttonProps
}: DateInputProps) {
  const { t, formatDateTime } = useI18n();
  const withTime = type === "datetime-local";
  const [open, setOpen] = useState(false);
  const [internal, setInternal] = useState(defaultValue);
  const current = value ?? internal;
  const selected = parseLocal(current);
  const time = current.slice(11, 16) || DEFAULT_TIME;
  const hidden = useRef<HTMLInputElement>(null);

  // A native form reset does not reach React state, so restore the default ourselves.
  useEffect(() => {
    const form = hidden.current?.form;
    if (!form) return;
    const reset = (event: Event) => queueMicrotask(() => !event.defaultPrevented && setInternal(defaultValue));
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [defaultValue]);

  function set(next: string) {
    setInternal(next);
    onChange?.({ target: { value: next, name } });
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) onBlur?.();
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button {...buttonProps} className={cn("w-full min-w-0 justify-between gap-2 px-3 font-normal", className)} disabled={disabled} type="button" variant="outline">
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {selected
              ? formatDateTime(selected, { ...withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }, timeZone: undefined })
              : (placeholder ?? (withTime ? t("Pick date and time") : t("Pick a date")))}
          </span>
          <CalendarDays aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      {name && <input disabled={disabled} name={name} ref={hidden} type="hidden" value={current} />}
      <PopoverContent align="start">
        <DayGrid
          max={max}
          min={min}
          value={current}
          onPick={(day) => {
            set(withTime ? `${day}T${time}` : day);
            if (!withTime) handleOpenChange(false);
          }}
        />
        <div className="mt-3 flex items-center gap-2">
          {withTime && (
            <Input
              aria-label={t("Time")}
              disabled={!selected}
              type="time"
              value={selected ? time : ""}
              onChange={(e) => e.target.value && set(`${current.slice(0, 10)}T${e.target.value}`)}
            />
          )}
          <Button className="ms-auto" disabled={!selected} size="sm" type="button" variant="ghost" onClick={() => set("")}>
            {t("Clear")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

interface FormDateFieldProps<TValues extends FieldValues> {
  control: Control<TValues>;
  name: FieldPath<TValues>;
  label: string;
  type?: "date" | "datetime-local";
  description?: string;
  min?: string;
  max?: string;
}

/** `FormInputField` for dates. */
export function FormDateField<TValues extends FieldValues>({ control, name, label, description, ...input }: FormDateFieldProps<TValues>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <DateInput {...input} {...field} />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
