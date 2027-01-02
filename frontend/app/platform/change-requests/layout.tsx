"use client";

import { useI18n } from "@/lib/i18n/context";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { ChangeRequestTabs } from "./change-request-tabs";

export default function ChangeRequestsLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="page-container">
      <PageHeader
        description={t("Organization owners ask here before changing sign-in, domains, integrations or going live.")}
        title={t("Change requests")}
      />
      <ChangeRequestTabs />
      <div className="mt-6">{children}</div>
    </div>
  );
}
