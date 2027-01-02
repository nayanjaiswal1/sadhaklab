"use client";

import { useI18n } from "@/lib/i18n/context";
import { humanizeKey } from "@/lib/humanize";
import { StatusBadge } from "@/components/shared/status-badge";
import Link from "next/link";
import { FilterPills } from "@/components/shared/filter-pills";
import { LocalTime } from "@/components/shared/local-time";
import { JobActions } from "@/components/jobs/job-actions";
import { PRIORITY_LABEL } from "@/lib/jobs/labels";
import {
  forceRetryJobAction,
  cancelJobAction,
  loadMoreAdminJobsAction,
} from "@/app/platform/jobs/actions";
import { InfiniteSentinel } from "@nayanjaiswal1/kit/ui/infinite-sentinel";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import { useInfinitePage } from "@/lib/use-infinite-page";
import ROUTES from "@/lib/routes";
import type { Job, JobStatus } from "@/lib/jobs/types";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";


const ALL_STATUSES: JobStatus[] = [
  "pending", "queued", "running", "success", "failed", "dead", "cancelled",
];


interface FilterParams {
  org_id?: string;
  status?: string;
  handler?: string;
}

interface Props {
  page: Page<Job>;
  canManage: boolean;
  currentParams: FilterParams;
}

function StatusFilterPills({ current, orgId, handler }: {
  current?: string;
  orgId?: string;
  handler?: string;
}) {
  const { t } = useI18n();
  const href = (status?: JobStatus) =>
    `${ROUTES.PLATFORM_JOBS}?${new URLSearchParams({
      ...(orgId && { org_id: orgId }),
      ...(handler && { handler }),
      ...(status && { status }),
    })}`;
  return (
    <FilterPills
      label={t("Filter jobs by status")}
      pills={[
        { label: t("All"), href: href(), active: !current },
        ...ALL_STATUSES.map((s) => ({ label: humanizeKey(s), href: href(s), active: current === s })),
      ]}
    />
  );
}

export function JobsTable({ page, canManage, currentParams }: Props) {
  const { t, text } = useI18n();
  const { items: jobs, hasMore, loading, fetchNext } = useInfinitePage(page, (cursor) =>
    loadMoreAdminJobsAction(currentParams, cursor),
  );

  return (
    <>
      <StatusFilterPills
        current={currentParams.status}
        handler={currentParams.handler}
        orgId={currentParams.org_id}
      />

      {jobs.length === 0 ? (
        <div className="empty-state mt-6">
          <p className="text-muted-foreground">{t("No jobs match the current filters.")}</p>
        </div>
      ) : (
        <ResponsiveTable className="mt-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
                <th className="pb-2 pe-6 font-medium">{t("Handler")}</th>
                <th className="pb-2 pe-4 font-medium">{t("Org")}</th>
                <th className="pb-2 pe-4 font-medium">{t("Status")}</th>
                <th className="pb-2 pe-4 font-medium">{t("Priority")}</th>
                <th className="pb-2 pe-4 font-medium">{t("Created")}</th>
                {canManage && <th className="pb-2 font-medium">{t("Actions")}</th>}
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr className="whitespace-nowrap border-b border-border last:border-0 hover:bg-muted/30 transition-colors" key={job.id}>
                  <td className="py-3 pe-6">
                    <Link
                      className="font-mono text-xs hover:text-primary hover:underline"
                      href={ROUTES.platformJob(job.id)}
                    >
                      {job.handler}
                    </Link>
                    {typeof job.payload?.task === "string" && (
                      <span className="ms-2 text-xs text-muted-foreground">{job.payload.task}</span>
                    )}
                    {(job.status === "failed" || job.status === "dead") && job.last_error && (
                      <p className="mt-1 max-w-md truncate font-mono text-xs text-destructive" title={text(job.last_error)}>
                        {text(job.last_error)}
                      </p>
                    )}
                  </td>
                  <td className="py-3 pe-4 text-muted-foreground">
                    {job.org_id ? (
                      <Link
                        className="hover:underline"
                        href={`${ROUTES.PLATFORM_JOBS}?org_id=${encodeURIComponent(job.org_id)}`}
                      >
                        {job.org_id.slice(0, 8)}…
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </td>
                  <td className="py-3 pe-4">
                    <StatusBadge status={job.status} />
                  </td>
                  <td className="py-3 pe-4 text-muted-foreground">
                    {text(PRIORITY_LABEL[job.priority])}
                  </td>
                  <td className="py-3 pe-4 text-muted-foreground">
                    <LocalTime iso={job.created_at} />
                  </td>
                  {canManage && (
                    <td className="py-3">
                      <JobActions
                        handler={job.handler}
                        status={job.status}
                        onCancel={cancelJobAction.bind(null, job.id)}
                        onRetry={forceRetryJobAction.bind(null, job.id)}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </ResponsiveTable>
      )}

      <InfiniteSentinel hasMore={hasMore} loading={loading} onVisible={fetchNext} />
    </>
  );
}
