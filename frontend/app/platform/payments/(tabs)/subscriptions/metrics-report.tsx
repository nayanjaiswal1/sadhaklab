"use client";

import { useI18n } from "@/lib/i18n/context";
import { formatMoney } from "@nayanjaiswal1/kit/lib/money";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import type { SubscriptionReport } from "@/lib/subscriptions/types";

export function MetricsReport({ report }: { report: SubscriptionReport }) {
  const { t } = useI18n();
  if (report.metrics.length === 0) {
    return (
      <div className="empty-state">
        <p className="text-muted-foreground">{t("No subscriptions yet. Monthly revenue, churn and lifetime value show here after the first one.")}</p>
      </div>
    );
  }
  return (
    <section aria-labelledby="metrics" className="space-y-4">
      <div className="space-y-1">
        <h2 className="section-title" id="metrics">{t("Recurring revenue")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("Yearly plans count as one twelfth per month. Trials are not in MRR. Churn is the share of customers paying {days} days ago who have since left.", { days: report.days })}
        </p>
      </div>
      {report.metrics.map((m) => (
        <div className="grid-stats" key={m.currency}>
          {[
            { label: t("MRR · {currency}", { currency: m.currency }), value: formatMoney(m.mrr_cents, m.currency), hint: t("{paying} paying, {failed} with a failed payment", { paying: m.paying, failed: m.past_due }) },
            { label: t("Active trials"), value: String(m.active_trials), hint: t("Not paying yet") },
            { label: t("Churn, {days} days", { days: report.days }), value: m.churn_percent === null ? t("Not enough data") : `${m.churn_percent}%`, hint: t("{left} of {total} left", { left: m.churned, total: m.paying_at_start }) },
            { label: t("Lifetime value"), value: m.ltv_cents === null ? t("Not enough data") : formatMoney(m.ltv_cents, m.currency), hint: m.arpu_cents === null ? t("No paying customers") : t("{amount} a month each", { amount: formatMoney(m.arpu_cents, m.currency) }) },
          ].map((s) => (
            <div className="card-base p-4" key={s.label}>
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{s.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{s.hint}</p>
            </div>
          ))}
        </div>
      ))}
      {report.revenue_by_plan.length > 0 && (
        <>
          <p className="text-sm text-muted-foreground" id="revenue-by-plan">{t("Payments received by plan in the last {days} days, minus refunds", { days: report.days })}</p>
          <ResponsiveTable>
            <table aria-labelledby="revenue-by-plan" className="w-full text-sm">
              <thead>
                <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
                  <th className="pb-2 pe-6 font-medium">{t("Plan")}</th>
                  <th className="pb-2 pe-6 font-medium">{t("Billing")}</th>
                  <th className="pb-2 pe-6 text-end font-medium">{t("Payments")}</th>
                  <th className="pb-2 text-end font-medium">{t("Revenue")}</th>
                </tr>
              </thead>
              <tbody>
                {report.revenue_by_plan.map((r) => (
                  <tr className="border-b border-border last:border-0" key={`${r.tier_id}-${r.interval}-${r.currency}`}>
                    <td className="py-3 pe-6">{r.tier_name}</td>
                    <td className="py-3 pe-6">{r.interval === "year" ? t("Yearly") : t("Monthly")}</td>
                    <td className="py-3 pe-6 text-end tabular-nums">{r.payments}</td>
                    <td className="py-3 text-end font-medium tabular-nums">{formatMoney(r.revenue_cents, r.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        </>
      )}
    </section>
  );
}
