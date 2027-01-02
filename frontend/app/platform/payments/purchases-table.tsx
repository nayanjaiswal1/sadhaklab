"use client";

import { useI18n } from "@/lib/i18n/context";
import Link from "next/link";

import { InfiniteSentinel } from "@nayanjaiswal1/kit/ui/infinite-sentinel";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { formatMoney } from "@nayanjaiswal1/kit/lib/money";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import { productLabel, purchaseStatusLabel, purchaseStatusVariant, type PlatformPurchase } from "@/lib/platform-payments";
import ROUTES from "@/lib/routes";
import { useInfinitePage } from "@/lib/use-infinite-page";
import { loadMorePlatformPurchasesAction } from "./actions";
import { EmailText } from "@/components/shared/email-text";

interface PurchasesTableProps {
  page: Page<PlatformPurchase>;
  query: string;
}

export function PurchasesTable({ page, query }: PurchasesTableProps) {
  const { t, text, formatDateTime } = useI18n();
  const { items, hasMore, loading, fetchNext } = useInfinitePage(page, (cursor) =>
    loadMorePlatformPurchasesAction(query, cursor),
  );

  return (
    <>
      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
              <th className="pb-2 pe-6 font-medium">{t("Purchase")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Buyer")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Provider")}</th>
              <th className="pb-2 pe-6 text-end font-medium">{t("Amount")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Date")}</th>
              <th className="pb-2 font-medium">{t("Status")}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr className="whitespace-nowrap border-b border-border last:border-0 hover:bg-muted/50" key={p.id}>
                <td className="min-w-0 py-3 pe-6">
                  <Link className="font-medium hover:underline" href={ROUTES.platformPurchase(p.id)}>
                    {p.product_name || text(productLabel(p.product_type))}
                  </Link>
                  <span className="ms-2 text-xs text-muted-foreground">{text(productLabel(p.product_type))} · {p.org_name}</span>
                </td>
                <td className="py-3 pe-6"><EmailText email={p.user_email} /></td>
                <td className="py-3 pe-6 capitalize">{p.provider}</td>
                <td className="py-3 pe-6 text-end tabular-nums">{formatMoney(p.amount_cents, p.currency)}</td>
                <td className="py-3 pe-6 text-muted-foreground">{formatDateTime(p.purchased_at)}</td>
                <td className="py-3">
                  <Badge variant={purchaseStatusVariant(p.status)}>{text(purchaseStatusLabel(p.status))}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ResponsiveTable>
      <InfiniteSentinel hasMore={hasMore} loading={loading} onVisible={fetchNext} />
    </>
  );
}
