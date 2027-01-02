"use client";

import { useState } from "react";
import { CADENCE_ORDER } from "@/components/habits/daily-habit-wheel";
import { HabitEntryForm } from "@/components/habits/habit-entry-form";
import { HabitGridRow } from "@/components/habits/habit-grid-row";
import { dateAt, daysInMonth, elapsedDays, todayInMonth } from "@/lib/habits/dates";
import { hasEntryForm } from "@/lib/habits/type-schemas";
import type { MetadataByKey } from "@/lib/habits/summaries";
import type { Habit } from "@/lib/server/habits";
import { cn } from "@/lib/utils";

interface HabitGridProps {
  habits: Habit[];
  month: string;
  today: string;
  counts: Map<string, number>;
  metadata: MetadataByKey;
  onDelete: (habitId: string) => void;
  onToggle: (habitId: string, period: string, done: boolean) => void;
  onSaveMetadata: (habitId: string, period: string, data: Record<string, unknown>) => Promise<boolean>;
  onCustomize: (habitId: string, icon: string, tags: string[]) => Promise<boolean>;
}

function showToday(el: HTMLDivElement | null) {
  const cell = el?.querySelector<HTMLElement>("[data-today]");
  const actions = el?.querySelector<HTMLElement>("[data-actions]");
  if (!el || !cell || !actions) return;
  const covered = getComputedStyle(actions).position === "sticky" ? actions.offsetWidth : 0;
  el.scrollLeft = cell.offsetLeft + cell.offsetWidth + covered - el.clientWidth;
}

export function HabitGrid({ habits, month, today: todayDate, counts, metadata, onDelete, onToggle, onSaveMetadata, onCustomize }: HabitGridProps) {
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const days = daysInMonth(month);
  const today = todayInMonth(month, todayDate);
  const elapsed = elapsedDays(month, days, todayDate);
  const todayPeriod = today !== null ? dateAt(month, today) : null;
  const orderedHabits = [...habits].sort((a, b) => CADENCE_ORDER[a.cadence] - CADENCE_ORDER[b.cadence]);
  const selectedHabit = orderedHabits.find((h) => h.id === selectedHabitId);

  return (
    <section>
      {orderedHabits.length === 0 ? (
        <p className="text-sm text-muted-foreground">No habits have these tags.</p>
      ) : (
        <div className="table-responsive" ref={showToday}>
          <table className="w-full min-w-max border-collapse text-sm">
            <thead>
              <tr className="whitespace-nowrap">
                <th className="sticky start-0 z-raised border-e border-b border-border bg-card p-2 text-start font-medium">
                  Habit
                </th>
                {Array.from({ length: days }, (_, i) => {
                  const day = i + 1;
                  const isToday = day === today;
                  return (
                    <th
                      className={cn(
                        "relative min-w-12 border-b lg:w-9 lg:min-w-9 p-1 text-center text-xs font-normal",
                        isToday ? "border-b-2 border-primary font-semibold text-primary" : "border-border text-muted-foreground",
                      )}
                      data-today={isToday || undefined}
                      key={`day-${day}`}
                    >
                      {day}
                      {isToday && <span className="sr-only"> (today)</span>}
                    </th>
                  );
                })}
                <th className="border-b border-border p-2 text-center text-xs font-medium text-muted-foreground">Completion</th>
                <th className="border-b border-border p-2 text-center text-xs font-medium text-muted-foreground">Streak</th>
                <th
                  data-actions
                  className="end-0 z-raised border-s border-b border-border bg-card p-2 text-center text-xs font-medium text-muted-foreground sm:sticky"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {orderedHabits.map((habit) => (
                <HabitGridRow
                  counts={counts}
                  days={days}
                  elapsed={elapsed}
                  habit={habit}
                  key={habit.id}
                  month={month}
                  selected={habit.id === selectedHabitId}
                  today={todayDate}
                  onCustomize={onCustomize}
                  onDelete={onDelete}
                  onSelect={() => setSelectedHabitId((prev) => (prev === habit.id ? null : habit.id))}
                  onToggle={onToggle}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedHabit && hasEntryForm(selectedHabit) && todayPeriod && (
        <div className="mt-4">
          <HabitEntryForm
            habit={selectedHabit}
            initialMetadata={metadata.get(`${selectedHabit.id}:${todayPeriod}`) ?? {}}
            period={todayPeriod}
            onClose={() => setSelectedHabitId(null)}
            onSave={(data) => onSaveMetadata(selectedHabit.id, todayPeriod, data)}
          />
        </div>
      )}
    </section>
  );
}
