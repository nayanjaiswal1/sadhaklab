"use client";

import { useI18n } from "@/lib/i18n/context";
import { parseAsString, useQueryStates } from "nuqs";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Input } from "@nayanjaiswal1/kit/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@nayanjaiswal1/kit/ui/select";
import { auditActionLabel } from "@/lib/audit-actions";
import { DateInput } from "@/components/shared/date-input";
import { LabeledField } from "@/components/shared/labeled-field";

const ALL = "all";

const FILTER_PARSERS = {
  actor: parseAsString,
  action: parseAsString,
  target_type: parseAsString,
  target_id: parseAsString,
  from: parseAsString,
  to: parseAsString,
  cursor: parseAsString,
};

interface AuditFiltersProps {
  actions: string[];
}

export function AuditFilters({ actions }: AuditFiltersProps) {
  const { t, text } = useI18n();
  const [filters, setFilters] = useQueryStates(FILTER_PARSERS, { shallow: false, throttleMs: 400 });
  const set = (patch: Partial<Record<keyof typeof FILTER_PARSERS, string | null>>) =>
    void setFilters({ ...patch, cursor: null });
  const active = Object.entries(filters).some(([key, value]) => key !== "cursor" && value);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <LabeledField htmlFor="audit-action" label={t("Action")}>
      <Select onValueChange={(v) => set({ action: v === ALL ? null : v })} value={filters.action ?? ALL}>
        <SelectTrigger className="w-full" id="audit-action">
          <SelectValue placeholder={t("Action")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t("All actions")}</SelectItem>
          {actions.map((a) => (
            <SelectItem key={a} value={a}>
              {text(auditActionLabel(a))}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      </LabeledField>
      <LabeledField htmlFor="audit-target-type" label={t("Target type")}>
      <Input
        id="audit-target-type"
        onChange={(e) => set({ target_type: e.target.value.trim() || null })}
        placeholder={t("user")}
        value={filters.target_type ?? ""}
      />
      </LabeledField>
      <LabeledField htmlFor="audit-target-id" label={t("Target ID")}>
      <Input
        id="audit-target-id"
        onChange={(e) => set({ target_id: e.target.value.trim() || null })}
        value={filters.target_id ?? ""}
      />
      </LabeledField>
      <LabeledField htmlFor="audit-from" label={t("From")}>
      <DateInput
        id="audit-from"
        max={filters.to ?? undefined}
        onChange={(e) => set({ from: e.target.value || null })}
        value={filters.from ?? ""}
      />
      </LabeledField>
      <LabeledField htmlFor="audit-to" label={t("To")}>
      <DateInput
        id="audit-to"
        min={filters.from ?? undefined}
        onChange={(e) => set({ to: e.target.value || null })}
        value={filters.to ?? ""}
      />
      </LabeledField>
      {active && (
        <Button
          className="w-full sm:col-span-2 lg:col-span-5 sm:w-fit"
          onClick={() => void setFilters({ actor: null, action: null, target_type: null, target_id: null, from: null, to: null, cursor: null })}
          variant="ghost"
        >
          {t("Clear filters")}
        </Button>
      )}
    </div>
  );
}
