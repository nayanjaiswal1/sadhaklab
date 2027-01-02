"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { CalendarCheck, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { parseAsArrayOf, parseAsBoolean, parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { toast } from "sonner";
import {
  clearHabitCompletionAction,
  createHabitAction,
  deleteHabitAction,
  setHabitCompletionAction,
  updateHabitAppearanceAction,
  updateHabitColorAction,
  updateHabitCompletionMetadataAction,
} from "@/app/(app)/habits/actions";
import { AddHabitInline } from "@/components/habits/add-habit-inline";
import { DailyHabitWheel } from "@/components/habits/daily-habit-wheel";
import { GymPerformanceCard } from "@/components/habits/gym-performance-card";
import { HabitExportButton } from "@/components/habits/habit-export-button";
import { HabitGrid } from "@/components/habits/habit-grid";
import { HabitPrintExport } from "@/components/habits/habit-print-export";
import { HabitViewSwitch } from "@/components/habits/habit-view-switch";
import { ReadingProgressCard } from "@/components/habits/reading-progress-card";
import { SleepQualityCard } from "@/components/habits/sleep-quality-chart";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { EmptyState } from "@nayanjaiswal1/kit/ui/empty-state";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import type { HabitColorValue } from "@/lib/constants";
import type { MetadataByKey } from "@/lib/habits/summaries";
import { addCount } from "@/lib/habits/counts";
import { monthLabel, shiftMonth } from "@/lib/habits/dates";
import type { CustomField, Habit, HabitCadence, HabitCompletion, HabitType } from "@/lib/server/habits";
import { cn } from "@/lib/utils";

export const VIEWS = ["grid", "wheel"] as const;
export const DEFAULT_VIEW: (typeof VIEWS)[number] = "grid";

function completionKey(habitId: string, period: string): string {
  return `${habitId}:${period}`;
}

interface HabitBoardProps {
  month: string;
  today: string;
  initialHabits: Habit[];
  initialCompletions: HabitCompletion[];
}

export function HabitBoard({ month, today, initialHabits, initialCompletions }: HabitBoardProps) {
  const { intlLocale } = useI18n();
  const [view] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault(DEFAULT_VIEW));
  const [selectedTags, setSelectedTags] = useQueryState("tags", parseAsArrayOf(parseAsString).withDefault([]));
  const [wheelEditable] = useQueryState("edit", parseAsBoolean.withDefault(false));
  const [habits, setHabits] = useState(initialHabits);
  const [counts, setCounts] = useState(
    () => new Map(initialCompletions.map((c) => [completionKey(c.habit_id, c.period_start), c.count])),
  );
  const [metadata, setMetadata] = useState<MetadataByKey>(
    () => new Map(initialCompletions.map((c) => [completionKey(c.habit_id, c.period_start), c.metadata ?? {}])),
  );

  async function handleAdd(
    name: string,
    cadence: HabitCadence,
    targetCount?: number,
    weekdays?: number[],
    type?: HabitType,
    customFields?: CustomField[],
  ) {
    const result = await createHabitAction(name, cadence, targetCount, weekdays, type, customFields);
    if (!result.ok || !result.data) {
      toast.error(result.error ?? "Couldn't add habit.");
      return;
    }
    setHabits((prev) => [...prev, result.data as Habit]);
  }

  function handleDelete(habitId: string) {
    const index = habits.findIndex((h) => h.id === habitId);
    const removed = habits[index];
    if (!removed) return;
    setHabits((prev) => prev.filter((h) => h.id !== habitId));
    let undone = false;
    const commit = async () => {
      if (undone) return;
      const result = await deleteHabitAction(habitId);
      if (!result.ok) {
        toast.error(result.error ?? "Couldn't delete habit.");
        setHabits((prev) => prev.toSpliced(index, 0, removed));
      }
    };
    toast(`Deleted ${removed.name}`, {
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          undone = true;
          setHabits((prev) => prev.toSpliced(index, 0, removed));
        },
      },
      onAutoClose: () => void commit(),
      onDismiss: () => void commit(),
    });
  }

  async function handleColorChange(habitId: string, color: HabitColorValue) {
    const prevColor = habits.find((h) => h.id === habitId)?.color;
    setHabits((prev) => prev.map((h) => (h.id === habitId ? { ...h, color } : h)));
    const result = await updateHabitColorAction(habitId, color);
    if (!result.ok) {
      toast.error(result.error ?? "Couldn't change that habit's color.");
      if (prevColor) setHabits((prev) => prev.map((h) => (h.id === habitId ? { ...h, color: prevColor } : h)));
    }
  }

  async function handleCustomize(habitId: string, icon: string, tags: string[]): Promise<boolean> {
    const prev = habits.find((h) => h.id === habitId);
    setHabits((p) => p.map((h) => (h.id === habitId ? { ...h, icon, tags } : h)));
    const result = await updateHabitAppearanceAction(habitId, { icon, tags });
    if (!result.ok) {
      toast.error(result.error ?? "Couldn't save that habit's icon and tags.");
      if (prev) setHabits((p) => p.map((h) => (h.id === habitId ? prev : h)));
      return false;
    }
    return true;
  }

  async function handleToggle(habitId: string, period: string, done: boolean) {
    const key = completionKey(habitId, period);
    const prevCount = counts.get(key) ?? 0;
    const delta = done ? -prevCount : 1;
    setCounts((prev) => addCount(prev, key, delta));
    const result = done
      ? await clearHabitCompletionAction(habitId, period)
      : await setHabitCompletionAction(habitId, period);
    if (!result.ok) {
      toast.error(result.error ?? "Couldn't save that check-off.");
      setCounts((prev) => addCount(prev, key, -delta));
    }
  }

  async function handleSaveMetadata(habitId: string, period: string, data: Record<string, unknown>): Promise<boolean> {
    const key = completionKey(habitId, period);
    const prevMetadata = metadata.get(key);
    const prevCount = counts.get(key) ?? 0;
    setMetadata((prev) => new Map(prev).set(key, data));
    if (prevCount === 0) setCounts((prev) => new Map(prev).set(key, 1));

    const result = await updateHabitCompletionMetadataAction(habitId, period, data);
    if (!result.ok) {
      toast.error(result.error ?? "Couldn't save that entry.");
      setMetadata((prev) => {
        const next = new Map(prev);
        if (prevMetadata) next.set(key, prevMetadata);
        else next.delete(key);
        return next;
      });
      if (prevCount === 0) {
        setCounts((prev) => {
          const next = new Map(prev);
          next.delete(key);
          return next;
        });
      }
      return false;
    }
    return true;
  }

  const monthHref = (by: number) => `/habits?month=${shiftMonth(month, by)}${view === DEFAULT_VIEW ? "" : `&view=${view}`}`;
  const allTags = Array.from(new Set(habits.flatMap((h) => h.tags))).sort((a, b) => a.localeCompare(b));
  const visibleHabits =
    selectedTags.length === 0 ? habits : habits.filter((h) => h.tags.some((t) => selectedTags.includes(t)));

  function toggleTag(tag: string) {
    void setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }

  return (
    <>
    <div className="flex flex-col gap-6 print:hidden">
      <PageHeader
        description={<p className="page-description">Check off what you did each day and see the month at a glance.</p>}
        title="Habit tracker"
      >
        {habits.length > 0 && <AddHabitInline onAdd={handleAdd} />}
      </PageHeader>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="-ms-3 flex items-center">
          <Button asChild size="icon" variant="ghost">
            <Link aria-label="Previous month" href={monthHref(-1)}>
              <ChevronLeft aria-hidden className="size-4" />
            </Link>
          </Button>
          <h2 className="subsection-title min-w-36 text-center">{monthLabel(month, intlLocale)}</h2>
          <Button asChild size="icon" variant="ghost">
            <Link aria-label="Next month" href={monthHref(1)}>
              <ChevronRight aria-hidden className="size-4" />
            </Link>
          </Button>
        </div>
        {habits.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="hidden md:block">
              <HabitViewSwitch />
            </div>
            <HabitExportButton />
          </div>
        )}
      </div>

      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {allTags.map((tag) => (
            <Button
              aria-pressed={selectedTags.includes(tag)}
              className={cn("h-7 rounded-full px-3 text-xs", !selectedTags.includes(tag) && "text-muted-foreground")}
              key={tag}
              size="sm"
              type="button"
              variant={selectedTags.includes(tag) ? "secondary" : "outline"}
              onClick={() => toggleTag(tag)}
            >
              {tag}
            </Button>
          ))}
          {selectedTags.length > 0 && (
            <Button
              className="h-7 px-2 text-xs text-muted-foreground"
              size="sm"
              type="button"
              variant="ghost"
              onClick={() => setSelectedTags([])}
            >
              Clear
            </Button>
          )}
        </div>
      )}

      {habits.length === 0 ? (
        <EmptyState action={<AddHabitInline onAdd={handleAdd} />} icon={<CalendarCheck />} title="No habits yet">
          Add one thing you want to do daily, weekly or monthly. Each check-off fills in a day of the month.
        </EmptyState>
      ) : (
        <>
          <div className={cn("flex flex-col gap-6", view === "wheel" && "md:hidden")}>
            <HabitGrid
              counts={counts}
              habits={visibleHabits}
              metadata={metadata}
              month={month}
              today={today}
              onCustomize={handleCustomize}
              onDelete={handleDelete}
              onSaveMetadata={handleSaveMetadata}
              onToggle={handleToggle}
            />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <SleepQualityCard habits={visibleHabits} metadata={metadata} month={month} today={today} />
              <GymPerformanceCard habits={visibleHabits} metadata={metadata} month={month} today={today} />
              <ReadingProgressCard habits={visibleHabits} metadata={metadata} month={month} today={today} />
            </div>
          </div>
          {view === "wheel" && (
            <div className="hidden md:block">
              <DailyHabitWheel
                counts={counts}
                editable={wheelEditable}
                habits={visibleHabits}
                month={month}
                today={today}
                onColorChange={handleColorChange}
                onDelete={handleDelete}
                onToggle={handleToggle}
              />
            </div>
          )}
        </>
      )}
    </div>
    {habits.length > 0 && <HabitPrintExport counts={counts} habits={visibleHabits} metadata={metadata} month={month} today={today} />}
    </>
  );
}
