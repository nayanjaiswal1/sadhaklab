import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import Link from "next/link";

import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { JobsTable } from "@/app/platform/jobs/jobs-table";
import { fetchAdminJobs } from "@/lib/jobs/admin-server";
import { JOBS_PAGE_SIZE, jobsToPage } from "@/lib/jobs/jobs-page";
import { AI_USAGE_DEFAULT_DAYS, AI_USAGE_RANGE_OPTIONS, formatCount, formatUsd, type AiUsageReport } from "@/lib/platform-ai-usage";
import { apiGet } from "@/lib/server/api";
import { isCurrentUserPlatformOwner, requirePlatformStaff } from "@/lib/server/auth";
import ROUTES from "@/lib/routes";
import { RangeFilter } from "../range-filter";
import { SliceTable } from "../slice-table";

const AI_JOB_HANDLER = "llm.task";
const DEAD_AI_JOBS = { handler: AI_JOB_HANDLER, status: "dead" };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("AI usage · Platform") };
}
export const dynamic = "force-dynamic";

export default async function PlatformAiUsagePage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { t, rich, formatDate } = await getI18n();
  await requirePlatformStaff();
  const sp = await searchParams;
  const days = AI_USAGE_RANGE_OPTIONS.find((o) => o.value === sp.days)?.value ?? AI_USAGE_DEFAULT_DAYS;
  const owner = await isCurrentUserPlatformOwner();
  const [report, deadJobs] = await Promise.all([
    apiGet<AiUsageReport>(`/api/admin/platform/ai-usage?days=${days}`),
    owner ? fetchAdminJobs({ ...DEAD_AI_JOBS, limit: JOBS_PAGE_SIZE }) : null,
  ]);
  const totals = report.totals;

  return (
    <>
      <RangeFilter />
      {report.failing.length > 0 && (
        <section className="card-base mt-6 border-destructive/30">
          <h2 className="section-title">{t("Models whose last call failed")}</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {report.failing.map((f) => (
              <li className="min-w-0" key={`${f.provider}:${f.model}`}>
                <p className="break-words text-sm">
                  <span className="font-mono">{f.model}</span>
                  <span className="text-muted-foreground"> · {f.provider} · {formatDate(f.last_at)}</span>
                </p>
                <p className="mt-1 break-words text-sm text-destructive">{f.reason || t("The reason was not recorded.")}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">
            {rich("A refused key or model id keeps failing until it is changed. Saved keys and the model for each task are in {settings}. The server setting comes from LLM_API_KEY and LLM_MODEL.", {
              settings: owner ? <Link className="underline hover:text-foreground" href={ROUTES.PLATFORM_AI_USAGE_SETTINGS} key="settings">{t("AI settings")}</Link> : t("AI settings"),
            })}
          </p>
        </section>
      )}
      {report.series.length === 0 ? (
        <div className="empty-state mt-6">
          <p className="text-muted-foreground">{t("No AI calls in this range.")}</p>
        </div>
      ) : (
        <>
          <div className="grid-stats mt-6">
            <Tile label={t("Estimated cost")} value={formatUsd(totals.cost_micros)} />
            <Tile label={t("Calls")} sub={t("{failed} failed · {ms} ms average", { failed: formatCount(totals.failures), ms: totals.avg_latency_ms })} value={formatCount(totals.calls)} />
            <Tile label={t("Tokens in / out")} value={`${formatCount(totals.input_tokens)} / ${formatCount(totals.output_tokens)}`} />
            <Tile label={t("Stopped by limits")} sub={t("{users} user quota · {orgs} org budget", { users: formatCount(totals.quota_hits), orgs: formatCount(totals.budget_hits) })} value={formatCount(totals.quota_hits + totals.budget_hits)} />
          </div>

          <section className="mt-8">
            <h2 className="section-title">{t("By model")}</h2>
            <div className="mt-3">
              <SliceTable label={t("Model")} rows={report.by_model} />
            </div>
          </section>

          <section className="mt-8">
            <h2 className="section-title">{t("By feature")}</h2>
            <div className="mt-3">
              <SliceTable label={t("Feature")} rows={report.by_feature} />
            </div>
          </section>

          <section className="mt-8">
            <h2 className="section-title">{t("By day (UTC)")}</h2>
            <div className="mt-3">
              <ResponsiveTable>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
                      <th className="pb-2 pe-6 font-medium">{t("Day")}</th>
                      <th className="pb-2 pe-6 text-end font-medium">{t("Calls")}</th>
                      <th className="pb-2 pe-6 text-end font-medium">{t("Failed")}</th>
                      <th className="pb-2 pe-6 text-end font-medium">{t("User quota hits")}</th>
                      <th className="pb-2 pe-6 text-end font-medium">{t("Org budget hits")}</th>
                      <th className="pb-2 text-end font-medium">{t("Cost")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.series.map((d) => (
                      <tr className="whitespace-nowrap border-b border-border last:border-0" key={d.day}>
                        <td className="py-3 pe-6">{formatDate(d.day)}</td>
                        <td className="py-3 pe-6 text-end tabular-nums">{formatCount(d.calls)}</td>
                        <td className="py-3 pe-6 text-end tabular-nums">{formatCount(d.failures)}</td>
                        <td className="py-3 pe-6 text-end tabular-nums">{formatCount(d.quota_hits)}</td>
                        <td className="py-3 pe-6 text-end tabular-nums">{formatCount(d.budget_hits)}</td>
                        <td className="py-3 text-end font-medium tabular-nums">{formatUsd(d.cost_micros)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ResponsiveTable>
            </div>
          </section>
        </>
      )}

      {deadJobs && deadJobs.jobs.length > 0 && (
        <section className="mt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="section-title">{t("Dead AI jobs")}</h2>
            <Link
              className="text-sm text-muted-foreground hover:text-foreground hover:underline"
              href={`${ROUTES.PLATFORM_JOBS}?${new URLSearchParams(DEAD_AI_JOBS).toString()}`}
            >
              {t("Open in Jobs")}
            </Link>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Background AI jobs that used up their retries, with the last error. Fix the cause, then retry them.")}
          </p>
          <div className="mt-3">
            <JobsTable canManage currentParams={DEAD_AI_JOBS} page={jobsToPage(deadJobs)} />
          </div>
        </section>
      )}
    </>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card-base p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}
