"use client";

import { useI18n } from "@/lib/i18n/context";
import Link from "next/link";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import { cancelWaitingOrgJobsAction } from "@/app/platform/jobs/actions";
import ROUTES from "@/lib/routes";
import { PLATFORM_JOBS_ORG_FILTER, type JobCounts, type OrgJobStats } from "@/lib/jobs/types";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";

interface Props {
  orgs: OrgJobStats[];
  platform: JobCounts;
  activeOrgId?: string;
}

function rowClass(active: boolean): string {
  return `whitespace-nowrap border-b border-border last:border-0 transition-colors ${active ? "bg-accent/40" : "hover:bg-muted/50"}`;
}

function ProblemCount({ count, orgFilter, status }: { count: number; orgFilter: string; status: "failed" | "dead" }) {
  if (count === 0) return <span className="text-muted-foreground">{count}</span>;
  return (
    <Link
      className="text-destructive font-medium hover:underline"
      href={`${ROUTES.PLATFORM_JOBS}?org_id=${encodeURIComponent(orgFilter)}&status=${status}`}
    >
      {count}
    </Link>
  );
}

function RunningCount({ count }: { count: number }) {
  return <span className={count > 0 ? "text-primary font-medium" : "text-muted-foreground"}>{count}</span>;
}

export function OrgStatsTable({ orgs, platform, activeOrgId }: Props) {
  const { t, plural } = useI18n();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">
        {t("Current totals. Each row counts exactly the jobs its links list; platform jobs belong to no organization.")}
      </p>
      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
              <th className="pb-2 pe-6 font-medium">{t("Organization")}</th>
              <th className="pb-2 pe-4 font-medium">{t("Running")}</th>
              <th className="pb-2 pe-4 font-medium">{t("Queued")}</th>
              <th className="pb-2 pe-4 font-medium">{t("Failed")}</th>
              <th className="pb-2 pe-4 font-medium">{t("Dead")}</th>
              <th className="pb-2 pe-4 font-medium">{t("Quota (concurrent / queued)")}</th>
              <th className="pb-2 font-medium">{t("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            <tr className={rowClass(activeOrgId === PLATFORM_JOBS_ORG_FILTER)}>
              <td className="py-3 pe-6">
                <Link className="font-medium hover:underline" href={`${ROUTES.PLATFORM_JOBS}?org_id=${encodeURIComponent(PLATFORM_JOBS_ORG_FILTER)}`}>
                  {t("Platform jobs")}
                </Link>
              </td>
              <td className="py-3 pe-4"><RunningCount count={platform.running} /></td>
              <td className="py-3 pe-4">{platform.queued}</td>
              <td className="py-3 pe-4"><ProblemCount count={platform.failed} orgFilter={PLATFORM_JOBS_ORG_FILTER} status="failed" /></td>
              <td className="py-3 pe-4"><ProblemCount count={platform.dead} orgFilter={PLATFORM_JOBS_ORG_FILTER} status="dead" /></td>
              <td className="py-3 pe-4 text-muted-foreground">{t("No quota")}</td>
              <td className="py-3" />
            </tr>
            {orgs.map((org) => (
              <tr className={rowClass(activeOrgId === org.org_id)} key={org.org_id}>
                <td className="py-3 pe-6">
                  <Link
                    className="font-medium hover:underline"
                    href={`${ROUTES.PLATFORM_JOBS}?org_id=${encodeURIComponent(org.org_id)}`}
                  >
                    {org.org_name}
                  </Link>
                </td>
                <td className="py-3 pe-4"><RunningCount count={org.running} /></td>
                <td className="py-3 pe-4">{org.queued}</td>
                <td className="py-3 pe-4"><ProblemCount count={org.failed} orgFilter={org.org_id} status="failed" /></td>
                <td className="py-3 pe-4"><ProblemCount count={org.dead} orgFilter={org.org_id} status="dead" /></td>
                <td className="py-3 pe-4 text-muted-foreground">
                  {org.quota.max_concurrent} / {org.quota.max_queued}
                  <Link
                    className="ms-3 text-sm text-primary hover:underline"
                    href={ROUTES.platformOrgQuotas(org.org_id)}
                  >
                    {t("Edit")}
                  </Link>
                </td>
                <td className="py-3">
                  {org.queued > 0 && (
                    <ConfirmActionButton
                      destructive
                      action={cancelWaitingOrgJobsAction.bind(null, org.org_id)}
                      ariaLabel={t("Cancel waiting jobs for {org}", { org: org.org_name })}
                      cancelLabel={t("Keep them")}
                      confirmLabel={t("Cancel jobs")}
                      description={plural({
                        one: "{count} waiting job will be cancelled. Running jobs keep going. This can't be undone; cancelled jobs have to be started again.",
                        other: "{count} waiting jobs will be cancelled. Running jobs keep going. This can't be undone; cancelled jobs have to be started again.",
                      }, org.queued)}
                      label={t("Cancel waiting")}
                      successMessage={t("Waiting jobs for {org} cancelled.", { org: org.org_name })}
                      title={t("Cancel waiting jobs for {org}?", { org: org.org_name })}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ResponsiveTable>
    </div>
  );
}
