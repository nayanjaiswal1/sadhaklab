import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { formatMoney } from "@nayanjaiswal1/kit/lib/money";
import { REVENUE_GRANULARITY_OPTIONS, REVENUE_RANGE_OPTIONS, type RevenueReport } from "@/lib/platform-payments";
import { apiGet } from "@/lib/server/api";
import { requirePlatformOwner } from "@/lib/server/auth";
import { RevenueFilters } from "../../revenue-filters";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Revenue · Platform") };
}
export const dynamic = "force-dynamic";

export default async function PlatformRevenuePage({ searchParams }: { searchParams: Promise<{ by?: string; days?: string }> }) {
  const { t, formatDate } = await getI18n();
  await requirePlatformOwner();
  const sp = await searchParams;
  const by = REVENUE_GRANULARITY_OPTIONS.find((o) => o.value === sp.by)?.value ?? "day";
  const days = REVENUE_RANGE_OPTIONS.find((o) => o.value === sp.days)?.value ?? "30";
  const report = await apiGet<RevenueReport>(`/api/admin/platform/payments/revenue?by=${by}&days=${days}`);

  const totals = new Map<string, { gross: number; refunds: number; net: number }>();
  for (const p of report.items) {
    const sum = totals.get(p.currency) ?? { gross: 0, refunds: 0, net: 0 };
    sum.gross += p.gross_cents;
    sum.refunds += p.refund_cents;
    sum.net += p.net_cents;
    totals.set(p.currency, sum);
  }

  return (
    <>
      <RevenueFilters />
      <p className="mt-3 text-sm text-muted-foreground">
        {t("Sales count when they were paid, refunds when they were refunded (UTC). Net is gross minus refunds.")}
      </p>
      {report.items.length === 0 ? (
        <div className="empty-state mt-6">
          <p className="text-muted-foreground">{t("No sales or refunds in this range.")}</p>
        </div>
      ) : (
        <>
          <div className="grid-stats mt-6">
            {[...totals].map(([currency, sum]) => (
              <div className="card-base p-4" key={currency}>
                <p className="text-xs text-muted-foreground">{t("Net · {currency}", { currency })}</p>
                <p className="mt-1 text-xl font-semibold tabular-nums">{formatMoney(sum.net, currency)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("{gross} gross − {refunds} refunds", { gross: formatMoney(sum.gross, currency), refunds: formatMoney(sum.refunds, currency) })}
                </p>
              </div>
            ))}
          </div>
          <section className="mt-6">
            <ResponsiveTable>
              <table className="w-full text-sm">
                <thead>
                  <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
                    <th className="pb-2 pe-6 font-medium">{by === "week" ? t("Week of") : t("Day")}</th>
                    <th className="pb-2 pe-6 text-end font-medium">{t("Sales")}</th>
                    <th className="pb-2 pe-6 text-end font-medium">{t("Gross")}</th>
                    <th className="pb-2 pe-6 text-end font-medium">{t("Refunds")}</th>
                    <th className="pb-2 text-end font-medium">{t("Net")}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.items.map((p) => (
                    <tr className="whitespace-nowrap border-b border-border last:border-0" key={`${p.bucket}-${p.currency}`}>
                      <td className="py-3 pe-6">{formatDate(p.bucket)}</td>
                      <td className="py-3 pe-6 text-end tabular-nums">{p.sales}</td>
                      <td className="py-3 pe-6 text-end tabular-nums">{formatMoney(p.gross_cents, p.currency)}</td>
                      <td className="py-3 pe-6 text-end tabular-nums">
                        {formatMoney(p.refund_cents, p.currency)}
                        {p.refunds > 0 && <span className="ms-1 text-xs text-muted-foreground">({p.refunds})</span>}
                      </td>
                      <td className="py-3 text-end font-medium tabular-nums">{formatMoney(p.net_cents, p.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ResponsiveTable>
          </section>
        </>
      )}
    </>
  );
}
