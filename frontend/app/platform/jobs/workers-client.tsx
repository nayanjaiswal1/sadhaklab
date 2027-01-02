"use client";

import { RelativeTime } from "@/components/shared/relative-time";
import { useI18n } from "@/lib/i18n/context";
import { useState, useEffect } from "react";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import type { WorkerHealthResponse } from "@/lib/jobs/admin-server";
import { apiFetch } from "@/lib/client/api";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { cn } from "@/lib/utils";

interface Props {
  initialData: WorkerHealthResponse;
}

export function WorkersClient({ initialData }: Props) {
  const { t, plural } = useI18n();
  const [data, setData] = useState<WorkerHealthResponse>(initialData);
  const [stale, setStale] = useState(false);
  const count = data.workers.length;

  useEffect(() => {
    const id = setInterval(async () => {
      if (document.hidden) return;
      const next = await apiFetch<WorkerHealthResponse>("/admin/jobs/workers");
      if (next) setData(next);
      setStale(!next);
    }, 15_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-3">
        <h2 className="section-title">{t("Worker health")}</h2>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span
            aria-hidden
            className={cn("h-1.5 w-1.5 shrink-0 rounded-full", stale ? "bg-warning" : count > 0 ? "bg-success" : "bg-destructive")}
          />
          {plural({ one: "{count} worker active", other: "{count} workers active" }, count)}
        </span>
      </div>
      <p className="mb-4 text-sm text-muted-foreground" role="status">
        {stale ? t("Couldn't refresh. Showing the last known state; trying again every 15 seconds.") : t("Every running job worker. Updates every 15 seconds.")}
      </p>
      {count === 0 ? (
        <div className="empty-state">
          <p className="font-medium">{t("No workers are running")}</p>
          <p className="text-sm text-muted-foreground">{t("Queued jobs wait until a worker starts. Check that the backend is up.")}</p>
        </div>
      ) : (
      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
              <th className="w-full pt-3 pb-2 ps-4 pe-6 font-medium">{t("Instance ID")}</th>
              <th className="pt-3 pb-2 pe-6 font-medium">{t("Slots")}</th>
              <th className="pt-3 pb-2 pe-6 font-medium">{t("Last seen")}</th>
              <th className="pt-3 pb-2 pe-4 font-medium">{t("Role")}</th>
            </tr>
          </thead>
          <tbody>
            {data.workers.map((worker) => {
              const pct =
                worker.slots_total > 0
                  ? Math.round((worker.slots_busy / worker.slots_total) * 100)
                  : 0;
              const isLeader = worker.instance_id === data.leader;

              return (
                <tr className="whitespace-nowrap border-b border-border last:border-0" key={worker.instance_id}>
                  <td className="py-3 ps-4 pe-6 sm:max-w-0">
                    <span className="block min-w-0 truncate font-mono text-xs" title={worker.instance_id}>
                      {worker.instance_id}
                    </span>
                  </td>
                  <td className="py-3 pe-6">
                    {/* eslint-disable-next-line no-restricted-syntax -- table column minimum width constraint is intentional */}
                    <div className="flex items-center gap-2 min-w-[120px]">
                      <div className="progress-track flex-1">
                        { }
                        <div
                          className="progress-fill"
                          style={{ "--progress": `${pct}%` } as React.CSSProperties}
                        />
                      </div>
                      <span className="text-muted-foreground text-xs shrink-0">
                        {worker.slots_busy}/{worker.slots_total}
                      </span>
                    </div>
                  </td>
                  <td suppressHydrationWarning className="py-3 pe-6 text-muted-foreground">
                    <RelativeTime iso={worker.last_seen} />
                  </td>
                  <td className="py-3 pe-4">
                    {isLeader ? (
                      <Badge variant="default">{t("Leader")}</Badge>
                    ) : (
                      <span className="text-muted-foreground text-xs">{t("Worker")}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </ResponsiveTable>
      )}
    </div>
  );
}
