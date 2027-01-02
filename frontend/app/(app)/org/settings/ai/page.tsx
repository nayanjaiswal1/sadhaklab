import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import { SectionHeader } from "@nayanjaiswal1/kit/ui/section-header";

import { AiSettingsPanel } from "@/components/ai-settings/ai-settings-panel";
import type { AiSettings } from "@/lib/ai-settings/types";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { apiGet } from "@/lib/server/api";
import { requireAnyPermission } from "@/lib/server/permissions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("AI keys · Organization settings") };
}

export default async function OrgAiSettingsPage() {
  const { t } = await getI18n();
  await requireAnyPermission([PERMISSIONS.ADMIN.MANAGE_SECURITY]);
  return (
    <div className="space-y-6">
      <SectionHeader
        description={t("Use your organization's own AI account. The provider bills your organization, and members' AI requests, including their answers and notes, are sent to it. Without a key, the site's AI is used.")}
        icon={KeyRound}
        title={t("AI keys")}
      />
      <AiSettingsPanel scope="org" settings={await apiGet<AiSettings>("/api/org/ai-models")} />
    </div>
  );
}
