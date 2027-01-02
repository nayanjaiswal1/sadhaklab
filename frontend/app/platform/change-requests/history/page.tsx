import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import { ChangeRequestHistory } from "@/components/change-requests/change-request-history";
import { getAdminChangeRequests } from "@/lib/server/change-requests";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Change request history") };
}
export const dynamic = "force-dynamic";

export default async function ChangeRequestHistoryPage() {
  const { t } = await getI18n();
  const all = await getAdminChangeRequests("all");
  const decided = all.filter((r) => r.status !== "pending");
  if (decided.length === 0) return <p className="empty-state">{t("No decisions yet.")}</p>;
  return <ChangeRequestHistory heading={null} requests={decided} showOrg />;
}
