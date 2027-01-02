"use client";

import { useI18n } from "@/lib/i18n/context";
import { useTransition } from "react";
import { parseAsString, useQueryState } from "nuqs";
import { Input } from "@nayanjaiswal1/kit/ui/input";

export function UserSearch() {
  const { t } = useI18n();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useQueryState(
    "search",
    parseAsString.withDefault("").withOptions({ shallow: false, throttleMs: 400, startTransition }),
  );

  return (
    <div className="flex w-full items-center gap-3 sm:w-auto">
      <Input
        aria-label={t("Search users")}
        className="w-full sm:w-80"
        onChange={(e) => void setSearch(e.target.value || null)}
        placeholder={t("Search by name or email")}
        type="search"
        value={search}
      />
      <span className="text-sm text-muted-foreground" role="status">{isPending ? t("Searching…") : ""}</span>
    </div>
  );
}
