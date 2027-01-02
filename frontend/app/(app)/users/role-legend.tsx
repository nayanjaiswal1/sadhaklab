"use client";

import { useI18n } from "@/lib/i18n/context";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@nayanjaiswal1/kit/ui/tooltip";
import { ROLE_ICONS } from "@/lib/auth/role-icons";
import { humanizeKey } from "@/lib/humanize";

export function RoleLegend() {
  const { t, text } = useI18n();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button aria-label={t("Role icon legend")} className="text-muted-foreground hover:text-foreground" type="button" variant="unstyled">
          <Info aria-hidden className="h-3 w-3" />
        </Button>
      </TooltipTrigger>
      <TooltipContent align="start" className="flex flex-col gap-1.5">
        {Object.entries(ROLE_ICONS).map(([name, Icon]) => (
          <div className="flex items-center gap-2" key={name}>
            <Icon aria-hidden className="h-3.5 w-3.5" />
            {text(humanizeKey(name))}
          </div>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}
