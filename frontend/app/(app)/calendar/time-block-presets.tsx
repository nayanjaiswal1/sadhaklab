"use client";

import { useI18n } from "@/lib/i18n/context";
import * as React from "react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Clock } from "lucide-react";

interface TimeBlockPresetsProps {
  onSelect: (minutes: number) => void;
}

const PRESET_MINUTES = [15, 30, 60, 90, 120, 180, 240];

export function TimeBlockPresets({ onSelect }: TimeBlockPresetsProps) {
  const { formatNumber, t } = useI18n();
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Clock className="h-4 w-4" />
        {t("Duration presets")}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {PRESET_MINUTES.map((minutes) => (
          <Button
            className="touch-target-dense text-xs"
            key={minutes}
            size="sm"
            type="button"
            variant="outline"
            onClick={() => onSelect(minutes)}
          >
            {minutes < 60
              ? formatNumber(minutes, { style: "unit", unit: "minute", unitDisplay: "short" })
              : formatNumber(minutes / 60, { style: "unit", unit: "hour", unitDisplay: "long" })}
          </Button>
        ))}
      </div>
    </div>
  );
}
