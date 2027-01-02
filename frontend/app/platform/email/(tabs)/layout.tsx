"use client";

import { useI18n } from "@/lib/i18n/context";
import { RouteTabs } from "@/components/layout/route-tabs";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import ROUTES from "@/lib/routes";

export default function PlatformEmailLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="page-container">
      <PageHeader
        description={t("Every email the platform sends, where it got to, and the addresses we no longer send to.")}
        title={t("Email")}
      />
      <div className="mt-6">
        <RouteTabs
          tabs={[
            { label: t("Delivery log"), href: ROUTES.PLATFORM_EMAIL, exact: true },
            { label: t("Suppressions"), href: ROUTES.PLATFORM_EMAIL_SUPPRESSIONS },
          ]}
        />
        {children}
      </div>
    </div>
  );
}
