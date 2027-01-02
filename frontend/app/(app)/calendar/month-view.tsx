"use client";

import { firstWeekday } from "@/lib/i18n/region";
import { useI18n } from "@/lib/i18n/context";
import { getMonthGridDays, isSameDay } from "@/app/(app)/calendar/calendar-math";
import { AgendaDayGroup } from "@/app/(app)/calendar/agenda-day-group";
import { EventBlock, layerMetaFor, primaryLayerFor } from "@/app/(app)/calendar/event-block";
import { QuickCreatePopover } from "@/app/(app)/calendar/quick-create-popover";
import { useNow } from "@/app/(app)/calendar/use-now";
import { Popover, PopoverAnchor } from "@nayanjaiswal1/kit/ui/popover";
import type { CalendarEvent, CalendarEventPriority } from "@/lib/calendar/types";
import { cn } from "@/lib/utils";

const MAX_CHIPS = 3;

interface MonthViewProps {
  anchor: Date;
  events: CalendarEvent[];
  currentUserId: string;
  creatingDay: Date | null;
  onDayClick: (day: Date) => void;
  onEventClick: (eventId: string) => void;
  onEventDropOnDay: (eventId: string, day: Date) => void;
  onCreateSubmit: (
    title: string,
    start: Date,
    end: Date,
    isTask: boolean,
    notes?: string,
    priority?: CalendarEventPriority,
    guests?: string[],
  ) => void;
  onCreateCancel: () => void;
}

export function MonthView({
  anchor,
  events,
  currentUserId,
  creatingDay,
  onDayClick,
  onEventClick,
  onEventDropOnDay,
  onCreateSubmit,
  onCreateCancel,
}: MonthViewProps) {
  const { formatDate, intlLocale, plural, t } = useI18n();
  const now = useNow();
  const gridDays = getMonthGridDays(anchor, firstWeekday(intlLocale));
  const weekdays = gridDays.slice(0, 7).map((d) => formatDate(d, { weekday: "short", timeZone: undefined }));
  const days = gridDays.map((day) => ({
    day,
    inMonth: day.getMonth() === anchor.getMonth(),
    isToday: Boolean(now && isSameDay(day, now)),
    dayEvents: events
      .filter((ev) => isSameDay(new Date(ev.starts_at), day))
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
  }));
  const monthDaysWithEvents = days.filter((d) => d.inMonth && d.dayEvents.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="overflow-hidden rounded-lg border border-border bg-border">
        <div className="grid grid-cols-7 gap-px">
          {weekdays.map((label) => (
            <div className="bg-muted py-2 text-center text-xs font-medium text-muted-foreground" key={label}>
              <abbr className="no-underline" title={label}>
                <span className="sm:hidden">{label.charAt(0)}</span>
                <span className="hidden sm:inline">{label}</span>
              </abbr>
            </div>
          ))}
          {days.map(({ day, inMonth, isToday, dayEvents }) => {
            const isCreatingHere = Boolean(creatingDay && isSameDay(creatingDay, day));
            const hidden = dayEvents.length - MAX_CHIPS;
            return (
              <Popover key={day.toISOString()} open={isCreatingHere} onOpenChange={(open) => !open && onCreateCancel()}>
                <PopoverAnchor asChild>
                  {/* eslint-disable jsx-a11y/prefer-tag-over-role -- the day cell hosts nested interactive EventBlocks and dnd handlers; a native <button> cannot contain interactive elements */}
                  <div
                    aria-label={plural(
                      { one: "{date}, {count} event. Press Enter to add an event.", other: "{date}, {count} events. Press Enter to add an event." },
                      dayEvents.length,
                      { date: formatDate(day, { weekday: "long", month: "long", day: "numeric", timeZone: undefined }) },
                    )}
                    className={cn(
                      "relative flex min-h-16 cursor-pointer flex-col gap-1 p-1 transition-colors duration-fast ease-smooth sm:min-h-28 sm:p-1.5",
                      inMonth ? "bg-card hover:bg-muted" : "bg-muted",
                    )}
                    role="button"
                    tabIndex={0}
                    onClick={() => onDayClick(day)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const eventId = e.dataTransfer.getData("text/calendar-event-id");
                      if (eventId) onEventDropOnDay(eventId, day);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onDayClick(day);
                      }
                    }}
                  >
                    {(isToday || isCreatingHere) && (
                      <span aria-hidden className={cn("pointer-events-none absolute inset-0", isCreatingHere ? "bg-primary/10" : "bg-primary/5")} />
                    )}
                    {isToday && <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-primary" />}
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center self-center rounded-full text-xs font-medium tabular-nums sm:self-start",
                        isToday ? "bg-primary font-semibold text-primary-foreground" : inMonth ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {day.getDate()}
                    </span>

                    {dayEvents.length > 0 && (
                      <span aria-hidden className="flex items-center justify-center gap-0.5 sm:hidden">
                        {dayEvents.slice(0, MAX_CHIPS).map((ev) => (
                          <span className={cn("h-1.5 w-1.5 rounded-full", layerMetaFor(primaryLayerFor(ev, currentUserId)).swatchClassName)} key={ev.id} />
                        ))}
                      </span>
                    )}

                    <div className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                      {dayEvents.slice(0, MAX_CHIPS).map((ev) => (
                        <EventBlock
                          draggable
                          event={ev}
                          key={ev.id}
                          layer={primaryLayerFor(ev, currentUserId)}
                          variant="month"
                          onClick={() => onEventClick(ev.id)}
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/calendar-event-id", ev.id);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                        />
                      ))}
                      {hidden > 0 && <span className="px-1.5 text-xs font-medium text-muted-foreground">+{hidden} more</span>}
                    </div>
                  </div>
                  {/* eslint-enable jsx-a11y/prefer-tag-over-role */}
                </PopoverAnchor>
                {isCreatingHere && (
                  <QuickCreatePopover
                    beside
                    defaultEnd={new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 30)}
                    defaultStart={new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0)}
                    onCancel={onCreateCancel}
                    onCreate={onCreateSubmit}
                  />
                )}
              </Popover>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:hidden">
        {monthDaysWithEvents.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">{t("Nothing scheduled this month. Tap a day to add an event.")}</p>
        ) : (
          monthDaysWithEvents.map(({ day, dayEvents, isToday }) => (
            <AgendaDayGroup
              currentUserId={currentUserId}
              day={day}
              events={dayEvents}
              isToday={isToday}
              key={day.toISOString()}
              onEventClick={onEventClick}
            />
          ))
        )}
      </div>
    </div>
  );
}
