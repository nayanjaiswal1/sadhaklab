import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { FeatureView } from "./feature-view";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Features · Platform") };
}

export default async function PlatformFeaturesPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const { search } = await searchParams;
  return <FeatureView search={search} />;
}
