import { getI18n } from "@/lib/server/i18n";
import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { cancelJobAction, forceRetryJobAction } from "@/app/platform/jobs/actions";
import { JobActions } from "@/components/jobs/job-actions";
import { JobRunsTable } from "@/components/jobs/job-runs-table";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { LocalTime } from "@/components/shared/local-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { humanizeKey } from "@/lib/humanize";
import { fetchAdminJobDetail } from "@/lib/jobs/admin-server";
import { formatDuration, PRIORITY_LABEL } from "@/lib/jobs/labels";
import ROUTES from "@/lib/routes";
import { nullIfMissing } from "@/lib/server/api";
import { requirePlatformOwner } from "@/lib/server/auth";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Job · Platform") };
}

function when(iso: string | null | undefined): ReactNode {
  return iso ? <LocalTime iso={iso} /> : "-";
}

export default async function PlatformJobDetailPage({ params }: PageProps) {
  const { t } = await getI18n();
  await requirePlatformOwner();
  const { id: jobID } = await params;

  const detail = await fetchAdminJobDetail(jobID).catch(nullIfMissing);
  if (!detail) notFound();
  const { job, runs } = detail;

  return (
    <div className="page-container">
      <Breadcrumb items={[{ href: ROUTES.PLATFORM_JOBS, label: t("Jobs") }, { label: job.handler }]} />

      <PageHeader
        badge={
          <>
            <StatusBadge status={job.status} />
            {job.job_type === "cron" && <Badge variant="outline">{t("Scheduled")}</Badge>}
          </>
        }
        description={<p className="page-description font-mono break-all">{job.id}</p>}
        title={job.handler}
      >
        <JobActions
          handler={job.handler}
          status={job.status}
          onCancel={cancelJobAction.bind(null, job.id)}
          onRetry={forceRetryJobAction.bind(null, job.id)}
        />
      </PageHeader>

      {job.last_error && (
        <section className="mt-6">
          <h2 className="subsection-title mb-3 text-destructive">{t("Last error")}</h2>
          <pre className="whitespace-pre-wrap break-words text-xs">{job.last_error}</pre>
        </section>
      )}

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="card-base space-y-3">
          <h2 className="subsection-title">{t("Job")}</h2>
          <InfoRow label={t("Priority")} value={PRIORITY_LABEL[job.priority]} />
          <InfoRow label={t("Type")} value={humanizeKey(job.job_type)} />
          <InfoRow label={t("Retries used")} value={`${job.retry_count} of ${job.max_retries}`} />
          <InfoRow label={t("Timeout")} value={formatDuration(job.timeout_ms)} />
          <InfoRow mono label={t("Organization")} value={job.org_id ?? "-"} />
          <InfoRow mono label={t("Created by")} value={job.created_by ?? "-"} />
          <InfoRow mono label={t("Worker")} value={job.worker_id ?? "-"} />
          <InfoRow mono label={t("Idempotency key")} value={job.idempotency_key ?? "-"} />
        </div>

        <div className="card-base space-y-3">
          <h2 className="subsection-title">{t("Timing")}</h2>
          <InfoRow label={t("Created")} value={when(job.created_at)} />
          <InfoRow label={t("Run at")} value={when(job.run_at)} />
          <InfoRow label={t("Claimed")} value={when(job.claimed_at)} />
          <InfoRow label={t("Last run")} value={when(job.last_run_at)} />
          <InfoRow label={t("Last duration")} value={formatDuration(job.last_duration_ms)} />
          <InfoRow label={t("Next run")} value={when(job.next_run_at)} />
          {job.schedule && <InfoRow mono label={t("Schedule")} value={job.schedule} />}
        </div>
      </div>

      <section className="mt-8">
        <h2 className="section-title mb-4">{t("Payload")}</h2>
        <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify(job.payload, null, 2)}</pre>
      </section>

      <section className="mt-8">
        <h2 className="section-title mb-4">{t("Run history")}</h2>
        <JobRunsTable runs={runs} />
      </section>
    </div>
  );
}

function InfoRow({ label, value, mono = false }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className={`text-sm text-end break-all ${mono ? "font-mono" : ""}`}>{value}</span>
    </div>
  );
}
