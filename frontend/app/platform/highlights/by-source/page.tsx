import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { HighlightGroupsTable } from "@/components/platform/highlight-groups-table";
import { HighlightsTabs } from "@/components/platform/highlights-tabs";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Highlights by source · Platform") };
}

export default async function PlatformHighlightsBySourcePage() {
  const { t } = await getI18n();
  return (
    <div className="page-container">
      <PageHeader title={t("Highlights by source")} description={t("Where people ask for explanations most: wiki pages, lessons or problems.")} />
      <HighlightsTabs />
      <HighlightGroupsTable by="source_type" keyLabel={t("Source")} />
    </div>
  );
}
