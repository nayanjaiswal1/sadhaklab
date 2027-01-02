"use client";

import { useI18n } from "@/lib/i18n/context";
import { ChevronLeft, ChevronRight, Download, ListChecks, Plus } from "lucide-react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@nayanjaiswal1/kit/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@nayanjaiswal1/kit/ui/tooltip";
import { SegmentedControl } from "@/app/(app)/calendar/segmented-control";
import { CALENDAR_LAYER_OPTIONS, CALENDAR_VIEW_OPTIONS } from "@/lib/calendar/types";
import type { CalendarLayer, CalendarView } from "@/lib/calendar/types";
import { translateOptions } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";

interface CalendarToolbarProps {
  view: CalendarView;
  rangeLabel: string;
  activeLayers: CalendarLayer[];
  tasksOnly: boolean;
  onViewChange: (view: CalendarView) => void;
  onNavigate: (direction: 1 | -1) => void;
  onToday: () => void;
  onToggleLayer: (layer: CalendarLayer) => void;
  onToggleTasksOnly: () => void;
  onNewEvent: () => void;
  onExportIcs: () => void;
}

export function CalendarToolbar({
  view,
  rangeLabel,
  activeLayers,
  tasksOnly,
  onViewChange,
  onNavigate,
  onToday,
  onToggleLayer,
  onToggleTasksOnly,
  onNewEvent,
  onExportIcs,
}: CalendarToolbarProps) {
  const { t, text } = useI18n();
  const activeSwatches = CALENDAR_LAYER_OPTIONS.filter((l) => activeLayers.includes(l.value));

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <h2 aria-live="polite" className="section-title min-w-0 flex-1 truncate">
            {rangeLabel}
          </h2>
          <Button className="touch-target-dense" size="sm" variant="outline" onClick={onToday}>
            {t("Today")}
          </Button>
          <div className="flex items-center rounded-md border border-border bg-background">
            <Button aria-label={t("Previous")} className="touch-target-dense rounded-e-none lg:h-9 lg:w-9" size="icon" variant="ghost" onClick={() => onNavigate(-1)}>
              <ChevronLeft aria-hidden />
            </Button>
            <span aria-hidden className="h-5 w-px bg-border" />
            <Button aria-label={t("Next")} className="touch-target-dense rounded-s-none lg:h-9 lg:w-9" size="icon" variant="ghost" onClick={() => onNavigate(1)}>
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <SegmentedControl
            className="w-full md:w-auto"
            label={t("Calendar view")}
            options={translateOptions(CALENDAR_VIEW_OPTIONS, text)}
            value={view}
            onChange={onViewChange}
          />

          <div className="flex min-w-0 items-center gap-2 md:ms-auto">
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button className="touch-target-dense shrink-0 gap-2" size="sm" variant="outline">
                      <span aria-hidden className="flex -space-x-1">
                        {activeSwatches.slice(0, 3).map((layer) => (
                          <span className={cn("h-2.5 w-2.5 rounded-full ring-2 ring-background", layer.swatchClassName)} key={layer.value} />
                        ))}
                      </span>
                      {t("Calendars")}
                    </Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>
                  {t("{shown} of {total} calendars shown", { shown: activeSwatches.length, total: CALENDAR_LAYER_OPTIONS.length })}
                </TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end">
                {CALENDAR_LAYER_OPTIONS.map((layer) => (
                  <DropdownMenuCheckboxItem
                    checked={activeLayers.includes(layer.value)}
                    className="min-h-11 lg:min-h-0"
                    key={layer.value}
                    onCheckedChange={() => onToggleLayer(layer.value)}
                    onSelect={(e) => e.preventDefault()}
                  >
                    <span aria-hidden className={cn("me-2 h-2.5 w-2.5 rounded-full", layer.swatchClassName)} />
                    {text(layer.label)}
                  </DropdownMenuCheckboxItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="min-h-11 lg:min-h-0" onSelect={onExportIcs}>
                  <Download aria-hidden className="h-4 w-4" />
                  {t("Export as .ics")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  aria-label={t("Show only my tasks, sorted by priority")}
                  aria-pressed={tasksOnly}
                  className="touch-target-dense shrink-0 gap-2"
                  size="sm"
                  variant={tasksOnly ? "default" : "outline"}
                  onClick={onToggleTasksOnly}
                >
                  <ListChecks aria-hidden className="hidden sm:block" />
                  {t("My tasks")}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t("Tasks only, sorted by priority")}</TooltipContent>
            </Tooltip>

            <Button className="touch-target-dense ms-auto shrink-0 md:ms-0" size="sm" onClick={onNewEvent}>
              <Plus aria-hidden />
              {t("New event")}
            </Button>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
