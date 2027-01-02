"use client";

import { useI18n } from "@/lib/i18n/context";
import { LocalTime } from "@/components/shared/local-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { formatDuration } from "@/lib/jobs/labels";
import type { JobRun } from "@/lib/jobs/types";

export function JobRunsTable({ runs }: { runs: JobRun[] }) {
  const { t, text } = useI18n();
  if (runs.length === 0) {
    return (
      <div className="empty-state">
        <p className="text-muted-foreground">{t("This job has not run yet.")}</p>
      </div>
    );
  }

  return (
    <ResponsiveTable>
      <table className="w-full text-sm">
        <thead>
          <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
            <th className="pb-2 pe-4 font-medium">{t("Attempt")}</th>
            <th className="pb-2 pe-4 font-medium">{t("Status")}</th>
            <th className="pb-2 pe-4 font-medium">{t("Worker")}</th>
            <th className="pb-2 pe-4 font-medium">{t("Started")}</th>
            <th className="pb-2 pe-4 font-medium">{t("Duration")}</th>
            <th className="pb-2 font-medium">{t("Error")}</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr className="border-b border-border align-top last:border-0" key={run.id}>
              <td className="py-3 pe-4 tabular-nums">{run.attempt}</td>
              <td className="py-3 pe-4"><StatusBadge status={run.status} /></td>
              <td className="break-all py-3 pe-4 font-mono text-xs text-muted-foreground">{run.worker_id}</td>
              <td className="whitespace-nowrap py-3 pe-4 text-muted-foreground">{run.started_at ? <LocalTime iso={run.started_at} /> : "-"}</td>
              <td className="whitespace-nowrap py-3 pe-4 text-muted-foreground">{formatDuration(run.duration_ms)}</td>
              <td className="min-w-0 break-words py-3 text-xs text-destructive">{text(run.error) || <span className="text-muted-foreground">-</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ResponsiveTable>
  );
}
