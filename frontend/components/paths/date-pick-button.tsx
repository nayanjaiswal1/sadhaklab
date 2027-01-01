"use client";

import { useState } from "react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@nayanjaiswal1/kit/ui/popover";
import { DayGrid } from "@/components/shared/date-input";

interface DatePickButtonProps {
  value: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  label: string;
  className?: string;
  onPick: (date: string) => void;
  children: React.ReactNode;
}

export function DatePickButton({ value, min, max, disabled, label, className, onPick, children }: DatePickButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button aria-label={label} className={className} disabled={disabled} type="button" variant="ghost">
          {children}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start">
        <DayGrid
          max={max}
          min={min}
          value={value}
          onPick={(day) => {
            setOpen(false);
            onPick(day);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
