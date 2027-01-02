"use client";

import { useI18n } from "@/lib/i18n/context";
import { parseAsString, useQueryState } from "nuqs";
import { Input } from "@nayanjaiswal1/kit/ui/input";

export function OrgSearch() {
  const { t } = useI18n();
  const [search, setSearch] = useQueryState(
    "search",
    parseAsString.withDefault("").withOptions({ shallow: false, throttleMs: 400 }),
  );

  return (
    <Input
      aria-label={t("Search organizations")}
      className="w-full sm:w-80"
      onChange={(e) => void setSearch(e.target.value || null)}
      placeholder={t("Search by name or slug")}
      type="search"
      value={search}
    />
  );
}
