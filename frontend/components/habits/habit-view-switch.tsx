"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { DEFAULT_VIEW, VIEWS } from "@/components/habits/habit-board";
import { Button } from "@nayanjaiswal1/kit/ui/button";

const LABELS: Record<(typeof VIEWS)[number], string> = { grid: "Grid", wheel: "Wheel" };

export function HabitViewSwitch() {
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault(DEFAULT_VIEW));
  return (
    <fieldset aria-label="Habit view" className="segment-track">
      {VIEWS.map((v) => (
        <Button aria-pressed={v === view} className="segment-item" key={v} type="button" variant="unstyled" onClick={() => void setView(v)}>
          {LABELS[v]}
        </Button>
      ))}
    </fieldset>
  );
}
