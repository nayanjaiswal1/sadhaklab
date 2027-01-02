import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FilterPills } from "@/components/shared/filter-pills";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { fetchOrgJobs, fetchOrgJobStats } from "@/lib/jobs/server";
import { OrgJobsTable } from "@/app/(app)/org/settings/jobs/org-jobs-table";
import { JOBS_PAGE_SIZE, jobsToPage } from "@/lib/jobs/jobs-page";
import { getMyPermissions, permissionDenied } from "@/lib/server/permissions";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import ROUTES from "@/lib/routes";
import { cn } from "@/lib/utils";
import { getCurrentOrgId } from "@/lib/server/claims";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Jobs · Organization settings") };
}


const STATUS_TABS = [
  { label: "All",       value: undefined },
  { label: "Running",   value: "running" },
  { label: "Failed",    value: "failed" },
  { label: "Dead",      value: "dead" },
  { label: "Success",   value: "success" },
] as const;

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; handler?: string }>;
}) {
  const { rich, t } = await getI18n();
  const myPerms = await getMyPermissions();
  if (!myPerms.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) {
    permissionDenied();
  }

  const orgId = await getCurrentOrgId();
  if (!orgId) redirect(ROUTES.ORG_SELECT);

  const { status, handler } = await searchParams;

  const [jobsPage, stats] = await Promise.all([
    fetchOrgJobs(orgId, { status, handler, limit: JOBS_PAGE_SIZE }),
    fetchOrgJobStats(orgId).catch(() => null),
  ]);

  const { jobs } = jobsPage;

  const handlerParam = handler ? `&handler=${encodeURIComponent(handler)}` : "";

  return (
    <div className="space-y-6">
      {!stats && (
        <p className="text-sm text-destructive" role="alert">{t("Couldn't load the job totals. Refresh to try again.")}</p>
      )}
      {stats && (
        <div className="card-base p-4 flex flex-wrap items-center gap-4 text-sm">
          <span className="text-muted-foreground">
            {rich("Running: {running} / {max} max", { running: <span className="font-semibold text-foreground" key="running">{stats.running}</span>, max: stats.quota.max_concurrent })}
          </span>
          <span className="text-muted-foreground">
            {rich("Queued: {queued} / {max} max", { queued: <span className="font-semibold text-foreground" key="queued">{stats.queued}</span>, max: stats.quota.max_queued })}
          </span>
          <span className="text-muted-foreground">
            {rich("Failed: {failed}", { failed: <span key="span" className={cn("font-semibold", stats.failed > 0 ? "text-destructive" : "text-foreground")}>{stats.failed}</span> })}
          </span>
          <span className="text-muted-foreground">
            {rich("Dead: {dead}", { dead: <span key="span" className={cn("font-semibold", stats.dead > 0 ? "text-destructive" : "text-foreground")}>{stats.dead}</span> })}
          </span>
        </div>
      )}

      <div className="card-base">
        <div className="page-header">
          <div>
            <h2 className="subsection-title">{t("Background jobs")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("Monitor and manage scheduled and one-time background tasks for your organization.")}
            </p>
          </div>
          {handler && (
            <Badge variant="secondary">
              {t("Handler: {handler}", { handler })}
            </Badge>
          )}
        </div>

        <div className="mb-6">
          <FilterPills
            label={t("Filter jobs by status")}
            pills={STATUS_TABS.map((tab) => ({
              label: tab.label,
              href: tab.value ? `?status=${tab.value}${handlerParam}` : `?${handlerParam.slice(1)}`,
              active: tab.value === status,
            }))}
          />
        </div>

        {jobs.length === 0 ? (
          <div className="empty-state py-12">
            <p className="text-sm text-muted-foreground">{t("No jobs found for the selected filter.")}</p>
          </div>
        ) : (
          <OrgJobsTable filter={{ status, handler }} orgId={orgId} page={jobsToPage(jobsPage)} />
        )}
      </div>
    </div>
  );
}
