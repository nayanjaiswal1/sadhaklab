"use client";

import type { LucideIcon } from "lucide-react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { cn } from "@/lib/utils";

interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: readonly { label: string; value: T; icon?: LucideIcon }[];
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedControl<T extends string>({ label, value, options, onChange, className }: SegmentedControlProps<T>) {
  return (
    <fieldset className={cn("segment-track", className)}>
      <legend className="sr-only">{label}</legend>
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        return (
          <Button
            aria-pressed={active}
            className="segment-item flex-1"
            key={opt.value}
            type="button"
            variant="unstyled"
            onClick={() => onChange(opt.value)}
          >
            {Icon && <Icon aria-hidden className="h-4 w-4" />}
            {opt.label}
          </Button>
        );
      })}
    </fieldset>
  );
}
