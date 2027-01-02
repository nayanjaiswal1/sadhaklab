import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import { getAdminChangeRequests } from "@/lib/server/change-requests";
import { ChangeRequestRow } from "./change-request-row";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Change requests") };
}
export const dynamic = "force-dynamic";

export default async function PendingChangeRequestsPage() {
  const { t } = await getI18n();
  const requests = await getAdminChangeRequests("pending");
  if (requests.length === 0) return <p className="empty-state">{t("Nothing waiting for review.")}</p>;
  return (
    <div className="space-y-4">
      {requests.map((r) => (
        <ChangeRequestRow key={r.id} request={r} />
      ))}
    </div>
  );
}
