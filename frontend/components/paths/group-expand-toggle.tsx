"use client";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { useGroupExpandSignal } from "@/components/paths/group-expand-context";
import { useI18n } from "@/lib/i18n/context";

export function GroupExpandToggle() {
  const { t } = useI18n();
  const { expandAll, collapseAll } = useGroupExpandSignal();

  return (
    <div className="-ms-3 inline-flex items-center sm:ms-0">
      <Button className="text-muted-foreground" size="sm" type="button" variant="ghost" onClick={expandAll}>
        {t("Expand all")}
      </Button>
      <Button className="text-muted-foreground" size="sm" type="button" variant="ghost" onClick={collapseAll}>
        {t("Collapse all")}
      </Button>
    </div>
  );
}
