import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import { isCurrentUserPlatformOwner } from "@/lib/server/auth";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { getAccessRequestNotify, getPendingAccessRequests, getSignupMode } from "@/lib/server/signup";
import { AccessSettingsPanel } from "./access-settings";
import { RequestList } from "./request-list";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Access requests") };
}
export const dynamic = "force-dynamic";

export default async function PlatformAccessRequestsPage() {
  const { t } = await getI18n();
  const [requestPage, mode, notify, isOwner] = await Promise.all([
    getPendingAccessRequests(),
    getSignupMode(),
    getAccessRequestNotify(),
    isCurrentUserPlatformOwner(),
  ]);

  return (
    <div className="page-container">
      <PageHeader
        description={
          isOwner
            ? t("Approving a request emails an invite to join as a learner.")
            : t("Platform admins can review and decline requests; only the platform owner can approve them.")
        }
        title={t("Access requests")}
      />

      {isOwner && (
        <div className="mt-6">
          <AccessSettingsPanel initial={{ mode, notify }} />
        </div>
      )}

      {requestPage.items.length === 0 ? (
        <p className="empty-state mt-6">{t("No pending requests.")}</p>
      ) : (
        <RequestList canApprove={isOwner} page={requestPage} />
      )}
    </div>
  );
}
