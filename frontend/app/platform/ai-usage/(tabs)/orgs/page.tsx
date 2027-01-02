import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { AI_USAGE_DEFAULT_DAYS, AI_USAGE_RANGE_OPTIONS, budgetUsedPct, formatCount, formatUsd, type AiUsageOrgReport } from "@/lib/platform-ai-usage";
import { apiGet } from "@/lib/server/api";
import { isCurrentUserPlatformOwner, requirePlatformStaff } from "@/lib/server/auth";
import { BudgetForm } from "../../budget-form";
import { RangeFilter } from "../../range-filter";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("AI usage by org · Platform") };
}
export const dynamic = "force-dynamic";

export default async function PlatformAiUsageOrgsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { t } = await getI18n();
  await requirePlatformStaff();
  const owner = await isCurrentUserPlatformOwner();
  const sp = await searchParams;
  const days = AI_USAGE_RANGE_OPTIONS.find((o) => o.value === sp.days)?.value ?? AI_USAGE_DEFAULT_DAYS;
  const { items, unattributed } = await apiGet<AiUsageOrgReport>(`/api/admin/platform/ai-usage/orgs?days=${days}`);
  const hasUnattributed = unattributed.calls + unattributed.quota_hits + unattributed.budget_hits > 0;

  return (
    <>
      <RangeFilter />
      <p className="mt-3 text-sm text-muted-foreground">
        {t("The 100 orgs that spent most in the range, plus any org with a budget. A budget is a monthly USD cap (UTC month): once an org reaches it, its AI features stop until next month. Platform staff and the org's admins are alerted at 80% and 100%.")}
        {!owner && <>{" "}{t("Only the platform owner can change budgets.")}</>}{" "}{t("Calls include failed ones. Calls made outside any org (background jobs without an org, platform tasks) are listed as “No organization” so the totals match the overview.")}
      </p>
      {items.length === 0 && !hasUnattributed ? (
        <div className="empty-state mt-6">
          <p className="text-muted-foreground">{t("No AI calls in this range.")}</p>
        </div>
      ) : (
        <section className="mt-6">
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead>
                <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
                  <th className="pb-2 pe-6 font-medium">{t("Org")}</th>
                  <th className="pb-2 pe-6 text-end font-medium">{t("Calls")}</th>
                  <th className="pb-2 pe-6 text-end font-medium">{t("Failed")}</th>
                  <th className="pb-2 pe-6 text-end font-medium">{t("Quota / budget hits")}</th>
                  <th className="pb-2 pe-6 text-end font-medium">{t("Cost in range")}</th>
                  <th className="pb-2 pe-6 text-end font-medium">{t("This month")}</th>
                  <th className="pb-2 text-end font-medium">{t("Monthly budget (USD)")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((o) => (
                  <tr className="whitespace-nowrap border-b border-border last:border-0" key={o.org_id}>
                    <td className="py-3 pe-6 font-medium">{o.org_name}</td>
                    <td className="py-3 pe-6 text-end tabular-nums">{formatCount(o.calls)}</td>
                    <td className="py-3 pe-6 text-end tabular-nums">{formatCount(o.failures)}</td>
                    <td className="py-3 pe-6 text-end tabular-nums">
                      {formatCount(o.quota_hits)} / {formatCount(o.budget_hits)}
                    </td>
                    <td className="py-3 pe-6 text-end tabular-nums">{formatUsd(o.cost_micros)}</td>
                    <td className="py-3 pe-6 text-end tabular-nums">
                      {formatUsd(o.month_spent_micros)}
                      {o.budget_micros !== null && (
                        <span className="ms-1 text-xs text-muted-foreground">
                          {t("of {budget} ({used}%)", { budget: formatUsd(o.budget_micros), used: budgetUsedPct(o) })}
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-end tabular-nums">
                      {owner ? (
                        <BudgetForm
                          budgetUsd={o.budget_micros === null ? null : o.budget_micros / 1_000_000}
                          orgId={o.org_id}
                          orgName={o.org_name}
                        />
                      ) : o.budget_micros === null ? (
                        <span className="text-muted-foreground">{t("No limit")}</span>
                      ) : (
                        formatUsd(o.budget_micros)
                      )}
                    </td>
                  </tr>
                ))}
                {hasUnattributed && (
                  <tr className="whitespace-nowrap border-b border-border last:border-0">
                    <td className="py-3 pe-6 font-medium text-muted-foreground">{t("No organization")}</td>
                    <td className="py-3 pe-6 text-end tabular-nums">{formatCount(unattributed.calls)}</td>
                    <td className="py-3 pe-6 text-end tabular-nums">{formatCount(unattributed.failures)}</td>
                    <td className="py-3 pe-6 text-end tabular-nums">
                      {formatCount(unattributed.quota_hits)} / {formatCount(unattributed.budget_hits)}
                    </td>
                    <td className="py-3 pe-6 text-end tabular-nums">{formatUsd(unattributed.cost_micros)}</td>
                    <td className="py-3 pe-6 text-end text-muted-foreground">-</td>
                    <td className="py-3 text-end text-muted-foreground">{t("Not applicable")}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </ResponsiveTable>
        </section>
      )}
    </>
  );
}
