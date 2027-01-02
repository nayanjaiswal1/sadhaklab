"use client";

import { useI18n } from "@/lib/i18n/context";
import { X } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nayanjaiswal1/kit/ui/select";
import { ORG_MEMBER_STATUS_OPTIONS, USER_SORT_OPTIONS } from "@/lib/constants";
import type { RoleOption } from "@/app/(app)/users/user-table";
import { humanizeKey } from "@/lib/humanize";

const STATUS_FILTERS = ["all", ...ORG_MEMBER_STATUS_OPTIONS.map((o) => o.value)] as const;
const STATUS_FILTER_LABEL: Record<(typeof STATUS_FILTERS)[number], string> = {
  all: "All statuses",
  ...Object.fromEntries(ORG_MEMBER_STATUS_OPTIONS.map((o) => [o.value, o.label])),
} as Record<(typeof STATUS_FILTERS)[number], string>;
const SORT_VALUES = USER_SORT_OPTIONS.map((o) => o.value);

const FILTER_PARSERS = {
  status: parseAsStringLiteral(STATUS_FILTERS).withDefault("all"),
  role: parseAsString.withDefault("all"),
  sort: parseAsStringLiteral(SORT_VALUES).withDefault("name"),
  page: parseAsString,
};

interface Props {
  roleOptions: RoleOption[];
}

export function UserFilters({ roleOptions }: Props) {
  const { t, text } = useI18n();
  const [filters, setFilters] = useQueryStates(FILTER_PARSERS, { shallow: false });
  const hasActiveFilters = filters.status !== "all" || filters.role !== "all";

  return (
    <>
      <Select
        value={filters.status}
        onValueChange={(v) => void setFilters({ status: v as (typeof STATUS_FILTERS)[number], page: null })}
      >
        <SelectTrigger aria-label={t("Filter by status")} className="w-full sm:w-40">
          <SelectValue>{text(STATUS_FILTER_LABEL[filters.status])}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {STATUS_FILTERS.map((f) => (
            <SelectItem key={f} value={f}>
              {text(STATUS_FILTER_LABEL[f])}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={filters.role} onValueChange={(v) => void setFilters({ role: v, page: null })}>
        <SelectTrigger aria-label={t("Filter by role")} className="w-full sm:w-40">
          <SelectValue>{filters.role === "all" ? t("All roles") : text(humanizeKey(filters.role))}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("All roles")}</SelectItem>
          {roleOptions.map((r) => (
            <SelectItem key={r.id} value={r.name}>
              {text(humanizeKey(r.name))}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={filters.sort}
        onValueChange={(v) => void setFilters({ sort: v as (typeof SORT_VALUES)[number], page: null })}
      >
        <SelectTrigger aria-label={t("Sort users")} className="col-span-2 w-full sm:w-44">
          <SelectValue>{text(USER_SORT_OPTIONS.find((o) => o.value === filters.sort)?.label)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {USER_SORT_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {text(o.label)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {hasActiveFilters && (
        <Button
          aria-label={t("Clear filters")}
          className="gap-1"
          size="sm"
          variant="ghost"
          onClick={() => void setFilters({ status: null, role: null, page: null })}
        >
          <X aria-hidden className="h-3.5 w-3.5" />
          {t("Clear")}
        </Button>
      )}
    </>
  );
}
