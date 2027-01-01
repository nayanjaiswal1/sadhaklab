"use client";

import { Button } from "@nayanjaiswal1/kit/ui/button";

export const DESIGN_SIDE_TABS = [
  { value: "guidance", label: "Guide" },
  { value: "chat", label: "Ask" },
  { value: "feedback", label: "Feedback" },
] as const;

type DesignSideTab = (typeof DESIGN_SIDE_TABS)[number]["value"];

const PILL_WIDTH = `calc((100% - 0.25rem) / ${DESIGN_SIDE_TABS.length})`;

interface DesignSideTabsProps {
  tab: DesignSideTab;
  onSelect: (tab: DesignSideTab) => void;
}

export function DesignSideTabs({ tab, onSelect }: DesignSideTabsProps) {
  const activeIndex = DESIGN_SIDE_TABS.findIndex((t) => t.value === tab);
  return (
    <div className="segmented w-full">
      <span aria-hidden className="segmented-pill h-11" style={{ "--i": activeIndex, width: PILL_WIDTH } as React.CSSProperties} />
      {DESIGN_SIDE_TABS.map((t) => (
        <Button
          aria-pressed={t.value === tab}
          className="segmented-item touch-target min-w-0 flex-1 text-sm"
          key={t.value}
          type="button"
          variant="unstyled"
          onClick={() => onSelect(t.value)}
        >
          {t.label}
        </Button>
      ))}
    </div>
  );
}
