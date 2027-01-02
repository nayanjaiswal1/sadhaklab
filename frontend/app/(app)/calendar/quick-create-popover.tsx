"use client";

import { useI18n } from "@/lib/i18n/context";
import { EnhancedQuickCreate, type EnhancedQuickCreateProps } from "@/app/(app)/calendar/enhanced-quick-create";
import { PopoverContent } from "@nayanjaiswal1/kit/ui/popover";
import { useMediaQuery } from "@nayanjaiswal1/kit/hooks/use-media-query";

const ROOM_BESIDE_CELL = "(min-width: 1024px)";

interface QuickCreatePopoverProps extends EnhancedQuickCreateProps {
  beside?: boolean;
}

export function QuickCreatePopover({ beside = false, ...form }: QuickCreatePopoverProps) {
  const { t } = useI18n();
  const wide = useMediaQuery(ROOM_BESIDE_CELL);
  return (
    <PopoverContent
      align={beside ? "start" : "center"}
      aria-label={t("New event")}
      className="flex max-h-(--radix-popover-content-available-height) w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden p-0"
      collisionPadding={16}
      side={beside && wide ? "right" : "bottom"}
      onClick={(e) => e.stopPropagation()}
    >
      <EnhancedQuickCreate {...form} />
    </PopoverContent>
  );
}
