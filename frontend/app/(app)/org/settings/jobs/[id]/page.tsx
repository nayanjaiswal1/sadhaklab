import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import { JobActions } from "@/components/jobs/job-actions";
import { JobRunsTable } from "@/components/jobs/job-runs-table";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import { LocalTime } from "@/components/shared/local-time";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatDuration, PRIORITY_LABEL } from "@/lib/jobs/labels";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { fetchJob } from "@/lib/jobs/server";
import { cancelJobAction, retryJobAction, pauseJobAction } from "@/app/(app)/org/settings/jobs/[id]/actions";
import { getMyPermissions, permissionDenied } from "@/lib/server/permissions";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import ROUTES from "@/lib/routes";
import { getCurrentOrgId } from "@/lib/server/claims";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Job · Organization settings") };
}

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { rich, t, plural, text } = await getI18n();
  const myPerms = await getMyPermissions();
  if (!myPerms.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) {
    permissionDenied();
  }

  const orgId = await getCurrentOrgId();
  if (!orgId) redirect(ROUTES.ORG_SELECT);

  const { id: jobId } = await params;
  let detail: Awaited<ReturnType<typeof fetchJob>>;
  try { detail = await fetchJob(orgId, jobId); } catch { notFound(); }

  const { job, runs } = detail;
  const isCron = job.job_type === "cron";
  const paused = job.status === "cancelled";

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ href: ROUTES.ORG_SETTINGS_JOBS, label: t("Jobs") }, { label: job.handler }]} />

      <div className="card-base space-y-5">
        <div className="page-header">
          <div>
            <h2 className="subsection-title text-foreground font-mono break-all">{job.handler}</h2>
            <p className="text-xs text-muted-foreground mt-1">{rich("ID: {span}", { span: <span key="span" className="font-mono">{job.id}</span> })}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <JobActions
              handler={job.handler}
              status={job.status}
              onCancel={cancelJobAction.bind(null, orgId, job.id)}
              onRetry={retryJobAction.bind(null, orgId, job.id)}
            />
            {isCron && (
              <ConfirmActionButton
                action={pauseJobAction.bind(null, orgId, job.id, !paused)}
                description={paused ? t("The job runs again at its next scheduled time.") : t("The job stops running on its schedule until you resume it.")}
                label={paused ? t("Resume schedule") : t("Pause schedule")}
                successMessage={paused ? t("Schedule resumed.") : t("Schedule paused.")}
                title={paused ? t("Resume this schedule?") : t("Pause this schedule?")}
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={job.status} />
          <span className="text-sm text-muted-foreground">{t("Priority: {priority}", { priority: text(PRIORITY_LABEL[job.priority]) })} · {isCron ? t("Scheduled") : t("One-time")}</span>
        </div>

        <dl className="grid-responsive-2 gap-4 text-sm">
          <div><dt className="text-muted-foreground mb-0.5">{t("Retries")}</dt><dd className="text-foreground font-medium">{job.retry_count} / {job.max_retries}</dd></div>
          <div><dt className="text-muted-foreground mb-0.5">{t("Timeout")}</dt><dd className="text-foreground font-medium">{formatDuration(job.timeout_ms)}</dd></div>
          <div><dt className="text-muted-foreground mb-0.5">{t("Scheduled at")}</dt><dd className="text-foreground font-medium"><LocalTime iso={job.run_at} /></dd></div>
          {job.last_run_at && <div><dt className="text-muted-foreground mb-0.5">{t("Last run")}</dt><dd className="text-foreground font-medium"><LocalTime iso={job.last_run_at} /></dd></div>}
          {isCron && job.schedule && <div><dt className="text-muted-foreground mb-0.5">{t("Schedule")}</dt><dd className="font-mono text-foreground">{job.schedule}</dd></div>}
          {isCron && job.next_run_at && <div><dt className="text-muted-foreground mb-0.5">{t("Next run")}</dt><dd className="text-foreground font-medium"><LocalTime iso={job.next_run_at} /></dd></div>}
        </dl>

        <div>
          <h3 className="subsection-title mb-2">{t("Payload")}</h3>
          <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify(job.payload, null, 2)}</pre>
        </div>

        {job.last_error && (
          <div>
            <h3 className="subsection-title mb-2 text-destructive">{t("Last error")}</h3>
            <pre className="whitespace-pre-wrap break-words text-xs">{job.last_error}</pre>
          </div>
        )}
      </div>

      <div className="card-base">
        <h3 className="subsection-title mb-4">
          {t("Run history")}
          {runs.length > 0 && <span className="ms-2 text-sm font-normal text-muted-foreground">({plural({ one: "{count} attempt", other: "{count} attempts" }, runs.length)})</span>}
        </h3>

        <JobRunsTable runs={runs} />
      </div>
    </div>
  );
}
