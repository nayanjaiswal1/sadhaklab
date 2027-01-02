"use client";

import { useI18n } from "@/lib/i18n/context";
import { RouteTabs } from "@/components/layout/route-tabs";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import ROUTES from "@/lib/routes";

export default function PlatformPaymentsLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="page-container">
      <PageHeader
        description={t("Every purchase on the platform, the gateway events behind them, and revenue. Amounts are in each purchase's own currency.")}
        title={t("Payments")}
      />
      <div className="mt-6">
        <RouteTabs
          tabs={[
            { label: t("Purchases"), href: ROUTES.PLATFORM_PAYMENTS, exact: true },
            { label: t("Webhooks"), href: ROUTES.PLATFORM_PAYMENTS_WEBHOOKS },
            { label: t("Taxes"), href: ROUTES.PLATFORM_PAYMENTS_TAXES },
            { label: t("Revenue"), href: ROUTES.PLATFORM_PAYMENTS_REVENUE },
            { label: t("Subscriptions"), href: ROUTES.PLATFORM_PAYMENTS_SUBSCRIPTIONS },
          ]}
        />
        {children}
      </div>
    </div>
  );
}
