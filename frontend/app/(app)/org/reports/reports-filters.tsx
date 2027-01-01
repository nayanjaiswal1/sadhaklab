"use client";

import { parseAsString, useQueryStates } from "nuqs";

import type { ReportOptions } from "@/lib/orgs/reports";

import { PickerField } from "./picker-field";
import { DateInput } from "@/components/shared/date-input";

const FILTER_PARAMS = {
  group_id: parseAsString,
  course_id: parseAsString,
  from: parseAsString,
  to: parseAsString,
};

interface ReportsFiltersProps {
  options: ReportOptions;
}

export function ReportsFilters({ options }: ReportsFiltersProps) {
  const [f, setF] = useQueryStates(
    { ...FILTER_PARAMS, cursor: parseAsString },
    { shallow: false, clearOnDefault: true },
  );
  const set = (patch: Partial<Record<keyof typeof FILTER_PARAMS, string | null>>) =>
    setF({ ...patch, cursor: null });

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <PickerField label="Group" onChange={(v) => set({ group_id: v })} options={options.groups} value={f.group_id} />
      <PickerField label="Course" onChange={(v) => set({ course_id: v })} options={options.courses} value={f.course_id} />
      <div className="flex min-w-0 flex-col gap-1.5">
        <label className="text-xs text-muted-foreground" htmlFor="report-from">
          Active from
        </label>
        <DateInput
          id="report-from"
          max={f.to ?? undefined}
          onChange={(e) => set({ from: e.target.value || null })}
          placeholder="Any date"
          value={f.from ?? ""}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <label className="text-xs text-muted-foreground" htmlFor="report-to">
          Active to
        </label>
        <DateInput
          id="report-to"
          min={f.from ?? undefined}
          onChange={(e) => set({ to: e.target.value || null })}
          placeholder="Any date"
          value={f.to ?? ""}
        />
      </div>
    </div>
  );
}
