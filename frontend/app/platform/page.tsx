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
import { formatDateTime } from "@/lib/tickets/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Platform overview" };

const BUDGET_WARN_PCT = 80;
const AI_USAGE_DAYS = 30;

const count = (n: number) => n.toLocaleString("en-IN");

function plural(n: number, one: string, many = `${one}s`) {
  return `${count(n)} ${n === 1 ? one : many}`;
}

function ago(iso: string | null): string {
  if (!iso) return "never";
  const hours = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000));
  if (hours < 1) return "under 1h ago";
  if (hours < 48) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default async function PlatformOverviewPage() {
  const [o, labs] = await Promise.all([getPlatformOverview(), getLabEconomics()]);
  const { queues: q, growth: g, ops } = o;
  const failed: string[] = [];
  const [events, ai] = ops
    ? await Promise.all([
        apiGet<{ items: { id: string }[] }>("/api/admin/platform/payments/events?filter=failed").catch(() => (failed.push("payment webhooks"), null)),
        apiGet<AiUsageOrgReport>(`/api/admin/platform/ai-usage/orgs?days=${AI_USAGE_DAYS}`).catch(() => (failed.push("AI budgets"), null)),
      ])
    : [null, null];

  const queues = [
    { key: "tickets", n: q.open_tickets, title: plural(q.open_tickets, "support ticket"), since: q.oldest_ticket_at, href: ROUTES.PLATFORM_QUEUE_TICKETS },
    { key: "reports", n: q.open_content_reports, title: plural(q.open_content_reports, "content report"), since: q.oldest_report_at, href: ROUTES.PLATFORM_QUEUE_REPORTS },
    { key: "access", n: q.pending_access_requests, title: plural(q.pending_access_requests, "access request"), since: q.oldest_access_request_at, href: ROUTES.PLATFORM_ACCESS_REQUESTS },
    { key: "changes", n: q.pending_change_requests, title: plural(q.pending_change_requests, "change request"), since: q.oldest_change_request_at, href: ROUTES.PLATFORM_CHANGE_REQUESTS },
  ];
  const waiting: AttentionItem[] = queues
    .filter((x) => x.n > 0)
    .map((x) => ({ key: x.key, title: x.title, detail: x.since && <>Oldest <AgeChip since={x.since} /></>, href: x.href }));
  if (ops && ops.failed_jobs_24h > 0) {
    waiting.push({ key: "jobs", title: `${plural(ops.failed_jobs_24h, "job")} failed in the last 24 hours`, href: `${ROUTES.PLATFORM_JOBS}?status=dead`, urgent: true });
  }
  if (events && events.items.length > 0) {
    waiting.push({ key: "webhooks", title: `${plural(events.items.length, "payment webhook")} failed`, href: ROUTES.PLATFORM_PAYMENTS_WEBHOOKS, urgent: true });
  }
  for (const org of ai?.items ?? []) {
    const used = budgetUsedPct(org);
    if (used >= BUDGET_WARN_PCT) {
      waiting.push({ key: org.org_id, title: `${org.org_name} has used ${used}% of its AI budget`, href: ROUTES.PLATFORM_AI_USAGE_ORGS, urgent: used >= 100 });
    }
  }

  const backupProblem = ops?.backup_stale ? "Backup is overdue" : ops && !ops.last_backup_at ? "No backup recorded" : null;
  const unhealthy = backupProblem !== null || (ops?.failed_jobs_24h ?? 0) > 0;

  return (
    <div className="page-container flex flex-col gap-4">
      <PageHeader title="Platform overview" />
      <LoadFailures names={failed} />
      {ops && (
        <p className={cn("text-sm", unhealthy ? "font-medium text-destructive" : "text-muted-foreground")}>
          {backupProblem ?? (unhealthy ? "Needs a look" : "Healthy")}
          {" · backup "}
          <span title={ops.last_backup_at ? formatDateTime(ops.last_backup_at) : undefined}>{ago(ops.last_backup_at)}</span>
          {" · restore drill "}
          <span title={ops.last_restore_drill_at ? formatDateTime(ops.last_restore_drill_at) : undefined}>{ago(ops.last_restore_drill_at)}</span>
        </p>
      )}

      <Block id="platform-waiting" title="Waiting for staff">
        <AttentionList empty={failed.length === 0 ? "Nothing is waiting on you." : undefined} items={waiting} />
      </Block>

      <Block id="platform-growth" title="This week">
        <p className="text-sm">
          {plural(g.signups_7d, "signup")} ({count(g.signups_30d)} in 30 days), {plural(g.active_users_7d, "active user")} ({count(g.active_users_30d)} in 30 days),{" "}
          <Link className="hover:underline" href={ROUTES.PLATFORM_ORGS}>{plural(g.active_orgs, "active organization")}</Link>.
        </p>
        <p className="text-sm text-muted-foreground">
          <Link className="hover:underline" href={ROUTES.PLATFORM_LAB_ECONOMICS}>
            {labs.host_monthly_cost_paise > 0
              ? `Lab hosting ${formatMoney(labs.host_monthly_cost_paise, "INR", "en-IN")} a month, ${count(Math.round(labs.lab_hours))} lab-hours in ${labs.window_days} days`
              : "Lab hosting cost is not set yet"}
          </Link>
        </p>
      </Block>
    </div>
  );
}
