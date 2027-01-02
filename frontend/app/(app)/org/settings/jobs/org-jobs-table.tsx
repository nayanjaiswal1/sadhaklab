"use client";

import { useI18n } from "@/lib/i18n/context";
import Link from "next/link";
import { JobActions } from "@/components/jobs/job-actions";
import { RelativeTime } from "@/components/shared/relative-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { InfiniteSentinel } from "@nayanjaiswal1/kit/ui/infinite-sentinel";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { cancelJobAction, loadMoreOrgJobsAction, retryJobAction } from "@/app/(app)/org/settings/jobs/[id]/actions";
import { formatDuration, PRIORITY_LABEL } from "@/lib/jobs/labels";
import type { Job } from "@/lib/jobs/types";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import { useInfinitePage } from "@/lib/use-infinite-page";

function JobRow({ job, orgId }: { job: Job; orgId: string }) {
  const { text } = useI18n();
  return (
    <tr className="whitespace-nowrap border-b border-border last:border-0 hover:bg-muted/40 transition-colors duration-[--duration-fast]">
      <td className="py-3 px-4">
        <Link
          className="font-mono text-sm text-foreground hover:text-primary transition-colors duration-[--duration-fast] break-all"
          href={`/org/settings/jobs/${job.id}`}
        >
          {job.handler}
        </Link>
        {job.job_type === "cron" && job.schedule && (
          <p className="text-xs text-muted-foreground mt-0.5">{job.schedule}</p>
        )}
      </td>
      <td className="py-3 px-4">
        <StatusBadge status={job.status} />
      </td>
      <td className="py-3 px-4 text-sm text-muted-foreground">{text(PRIORITY_LABEL[job.priority])}</td>
      <td className="py-3 px-4 text-sm text-muted-foreground whitespace-nowrap">
        <RelativeTime iso={job.created_at} />
      </td>
      <td className="py-3 px-4 text-sm text-muted-foreground whitespace-nowrap">
        {formatDuration(job.last_duration_ms)}
      </td>
      <td className="py-3 px-4">
        <JobActions
          handler={job.handler}
          status={job.status}
          onCancel={cancelJobAction.bind(null, orgId, job.id)}
          onRetry={retryJobAction.bind(null, orgId, job.id)}
        />
      </td>
    </tr>
  );
}

interface OrgJobsTableProps {
  orgId: string;
  page: Page<Job>;
  filter: { status?: string; handler?: string };
}

export function OrgJobsTable({ orgId, page, filter }: OrgJobsTableProps) {
  const { t } = useI18n();
  const { items: jobs, hasMore, loading, fetchNext } = useInfinitePage(page, (cursor) =>
    loadMoreOrgJobsAction(orgId, filter, cursor),
  );

  return (
    <>
      <ResponsiveTable>
        <table className="w-full text-start">
          <thead>
            <tr className="whitespace-nowrap border-b border-border">
              <th className="pb-3 px-4 section-label">{t("Handler")}</th>
              <th className="pb-3 px-4 section-label">{t("Status")}</th>
              <th className="pb-3 px-4 section-label">{t("Priority")}</th>
              <th className="pb-3 px-4 section-label">{t("Created")}</th>
              <th className="pb-3 px-4 section-label">{t("Duration")}</th>
              <th className="pb-3 px-4 section-label">{t("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <JobRow job={job} key={job.id} orgId={orgId} />
            ))}
          </tbody>
        </table>
      </ResponsiveTable>
      <InfiniteSentinel hasMore={hasMore} loading={loading} onVisible={fetchNext} />
    </>
  );
}
