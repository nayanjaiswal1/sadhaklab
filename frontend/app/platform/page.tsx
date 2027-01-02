import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import Link from "next/link";

import { formatMoney } from "@nayanjaiswal1/kit/lib/money";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { AgeChip } from "@/app/(app)/dashboard/_components/age-chip";
import { AttentionList, LoadFailures, type AttentionItem } from "@/app/(app)/dashboard/_components/attention-list";
import { Block } from "@/app/(app)/dashboard/_components/block";
import { budgetUsedPct, type AiUsageOrgReport } from "@/lib/platform-ai-usage";
import ROUTES from "@/lib/routes";
import { apiGet } from "@/lib/server/api";
import { getLabEconomics } from "@/lib/server/lab-economics";
import { getPlatformOverview } from "@/lib/server/platform-overview";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Platform overview") };
}

const BUDGET_WARN_PCT = 80;
const AI_USAGE_DAYS = 30;


export default async function PlatformOverviewPage() {
  const { rich, t, plural, formatDateTime, formatNumber, formatRelative } = await getI18n();
  const ago = (iso: string | null) => (iso ? formatRelative(iso) : t("never"));
  const [o, labs] = await Promise.all([getPlatformOverview(), getLabEconomics()]);
  const { queues: q, growth: g, ops } = o;
  const failed: string[] = [];
  const ai = ops
    ? await apiGet<AiUsageOrgReport>(`/api/admin/platform/ai-usage/orgs?days=${AI_USAGE_DAYS}`).catch(() => (failed.push("AI budgets"), null))
    : null;

  const queues = [
    { key: "tickets", n: q.open_tickets, title: plural({ one: "{count} support ticket", other: "{count} support tickets" }, q.open_tickets), since: q.oldest_ticket_at, href: ROUTES.PLATFORM_QUEUE_TICKETS },
    { key: "reports", n: q.open_content_reports, title: plural({ one: "{count} content report", other: "{count} content reports" }, q.open_content_reports), since: q.oldest_report_at, href: ROUTES.PLATFORM_QUEUE_REPORTS },
    { key: "access", n: q.pending_access_requests, title: plural({ one: "{count} access request", other: "{count} access requests" }, q.pending_access_requests), since: q.oldest_access_request_at, href: ROUTES.PLATFORM_ACCESS_REQUESTS },
    { key: "changes", n: q.pending_change_requests, title: plural({ one: "{count} change request", other: "{count} change requests" }, q.pending_change_requests), since: q.oldest_change_request_at, href: ROUTES.PLATFORM_CHANGE_REQUESTS },
  ];
  const waiting: AttentionItem[] = queues
    .filter((x) => x.n > 0)
    .map((x) => ({ key: x.key, title: x.title, detail: x.since && <>{rich("Oldest {agechip}", { agechip: <AgeChip key="agechip" since={x.since} /> })}</>, href: x.href }));
  if (ops && ops.failed_jobs_24h > 0) {
    waiting.push({ key: "jobs", title: plural({ one: "{count} job failed in the last 24 hours", other: "{count} jobs failed in the last 24 hours" }, ops.failed_jobs_24h), href: `${ROUTES.PLATFORM_JOBS}?status=dead`, urgent: true });
  }
  if (ops && ops.failed_webhooks > 0) {
    waiting.push({ key: "webhooks", title: plural({ one: "{count} payment webhook failed", other: "{count} payment webhooks failed" }, ops.failed_webhooks), href: ROUTES.PLATFORM_PAYMENTS_WEBHOOKS, urgent: true });
  }
  for (const org of ai?.items ?? []) {
    const used = budgetUsedPct(org);
    if (used >= BUDGET_WARN_PCT) {
      waiting.push({ key: org.org_id, title: t("{org} has used {used}% of its AI budget", { org: org.org_name, used }), href: ROUTES.PLATFORM_AI_USAGE_ORGS, urgent: used >= 100 });
    }
  }

  const backupProblem = ops?.backup_stale ? t("Backup is overdue") : ops && !ops.last_backup_at ? t("No backup recorded") : null;
  const unhealthy = backupProblem !== null || (ops?.failed_jobs_24h ?? 0) > 0;

  return (
    <div className="page-container flex flex-col gap-4">
      <PageHeader title={t("Platform overview")} />
      <LoadFailures names={failed} />
      {ops && (
        <p className={cn("text-sm", unhealthy ? "font-medium text-destructive" : "text-muted-foreground")}>
          {rich("{state} · backup {backup} · restore drill {drill}", {
            state: backupProblem ?? (unhealthy ? t("Needs a look") : t("Healthy")),
            backup: <span key="backup" title={ops.last_backup_at ? formatDateTime(ops.last_backup_at) : undefined}>{ago(ops.last_backup_at)}</span>,
            drill: <span key="drill" title={ops.last_restore_drill_at ? formatDateTime(ops.last_restore_drill_at) : undefined}>{ago(ops.last_restore_drill_at)}</span>,
          })}
        </p>
      )}

      <Block id="platform-waiting" title={t("Waiting for staff")}>
        <AttentionList empty={failed.length === 0 ? t("Nothing is waiting on you.") : undefined} items={waiting} />
      </Block>

      <Block id="platform-growth" title={t("This week")}>
        <p className="text-sm">
          {rich("{signups} ({signupsMonth} in 30 days), {active} ({activeMonth} in 30 days), {orgs}.", {
            signups: plural({ one: "{count} signup", other: "{count} signups" }, g.signups_7d),
            signupsMonth: formatNumber(g.signups_30d),
            active: plural({ one: "{count} active user", other: "{count} active users" }, g.active_users_7d),
            activeMonth: formatNumber(g.active_users_30d),
            orgs: <Link className="hover:underline" href={ROUTES.PLATFORM_ORGS} key="orgs">{plural({ one: "{count} active organization", other: "{count} active organizations" }, g.active_orgs)}</Link>,
          })}
        </p>
        <p className="text-sm text-muted-foreground">
          <Link className="hover:underline" href={ROUTES.PLATFORM_LAB_ECONOMICS}>
            {labs.host_monthly_cost_paise > 0
              ? t("Lab hosting {hostMonthlyCostPaise} a month, {count} lab-hours in {windowDays} days", { hostMonthlyCostPaise: formatMoney(labs.host_monthly_cost_paise, "INR", "en-IN"), count: formatNumber(Math.round(labs.lab_hours)), windowDays: labs.window_days })
              : t("Lab hosting cost is not set yet")}
          </Link>
        </p>
      </Block>
    </div>
  );
}
