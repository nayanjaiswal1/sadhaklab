import { KeyRound } from "lucide-react";
import { SectionHeader } from "@nayanjaiswal1/kit/ui/section-header";

import { AiSettingsPanel } from "@/components/ai-settings/ai-settings-panel";
import type { AiSettings } from "@/lib/ai-settings/types";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { apiGet } from "@/lib/server/api";
import { requireAnyPermission } from "@/lib/server/permissions";

export const metadata = { title: "AI keys" };

export default async function SettingsAiPage() {
  await requireAnyPermission([PERMISSIONS.CONTENT.OWN_AI_KEY]);
  return (
    <div className="space-y-6">
      <SectionHeader
        description="Use your own AI account for your AI features. The provider bills you, and your requests are sent to it. Assessments are always graded with your organization's AI."
        icon={KeyRound}
        title="AI keys"
      />
      <AiSettingsPanel scope="user" settings={await apiGet<AiSettings>("/api/user/ai-models")} />
    </div>
  );
}
