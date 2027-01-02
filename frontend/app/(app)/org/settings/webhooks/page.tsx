import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { Webhook } from "lucide-react";
import { SectionHeader } from "@nayanjaiswal1/kit/ui/section-header";
import { getWebhooks } from "@/lib/orgs/server";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { getMyPermissions, permissionDenied } from "@/lib/server/permissions";
import { WebhookCard } from "@/app/(app)/org/settings/webhooks/webhook-card";
import { WebhookForm } from "@/app/(app)/org/settings/webhooks/webhook-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Webhooks · Organization settings") };
}

export default async function WebhooksPage() {
  const { t } = await getI18n();
  const myPerms = await getMyPermissions();
  if (!myPerms.includes(PERMISSIONS.ADMIN.MANAGE_SECURITY)) permissionDenied();

  const { items, events } = await getWebhooks();

  return (
    <div className="space-y-6">
      <div className="card-base">
        <SectionHeader
          description={t("Send enrollments, completions, certificates and payments to your CRM, Zapier or your own server as they happen. Events include the learner's name and email, and every request is signed.")}
          icon={Webhook}
          title={t("Add a webhook")}
        />
        <div className="mt-6">
          <WebhookForm key={items.length} endpoint={null} events={events} />
        </div>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("No webhooks yet.")}</p>
      ) : (
        items.map((e) => <WebhookCard endpoint={e} events={events} key={e.id} />)
      )}
    </div>
  );
}
