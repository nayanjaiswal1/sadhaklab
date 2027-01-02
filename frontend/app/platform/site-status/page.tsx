import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { requirePlatformOwner } from "@/lib/server/auth";
import { getAdminSiteStatus } from "@/lib/server/site-status";
import { BannerForm } from "./banner-form";
import { MaintenanceCard } from "./maintenance-card";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Site status · Platform") };
}
export const dynamic = "force-dynamic";

export default async function PlatformSiteStatusPage() {
  const { t } = await getI18n();
  await requirePlatformOwner();
  const status = await getAdminSiteStatus();

  return (
    <div className="page-container">
      <PageHeader
        description={t("Tell every visitor about an incident or planned downtime, or pause all writes while you work.")}
        title={t("Site status")}
      />
      <div className="mt-6 stack-md">
        <BannerForm banner={status.banner} />
        <MaintenanceCard maintenance={status.maintenance} />
      </div>
    </div>
  );
}
