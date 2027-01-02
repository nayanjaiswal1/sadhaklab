import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { HighlightGroupsTable } from "@/components/platform/highlight-groups-table";
import { HighlightsTabs } from "@/components/platform/highlights-tabs";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Highlights by model · Platform") };
}

export default async function PlatformHighlightsByModelPage() {
  const { t } = await getI18n();
  return (
    <div className="page-container">
      <PageHeader title={t("Highlights by model")} description={t("Which AI model wrote the saved explanations, and how often each is reused.")} />
      <HighlightsTabs />
      <HighlightGroupsTable by="model_used" keyLabel={t("Model")} />
    </div>
  );
}
