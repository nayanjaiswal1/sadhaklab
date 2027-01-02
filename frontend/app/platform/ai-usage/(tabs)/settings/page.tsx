import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import { AiSettingsPanel } from "@/components/ai-settings/ai-settings-panel";
import type { AiSettings } from "@/lib/ai-settings/types";
import { apiGet } from "@/lib/server/api";
import { requirePlatformOwner } from "@/lib/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("AI settings · Platform") };
}
export const dynamic = "force-dynamic";

export default async function PlatformAiSettingsPage() {
  await requirePlatformOwner();
  return <AiSettingsPanel scope="site" settings={await apiGet<AiSettings>("/api/admin/platform/ai-models")} />;
}
