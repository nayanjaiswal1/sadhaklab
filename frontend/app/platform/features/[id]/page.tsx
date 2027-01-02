import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { FeatureView } from "../feature-view";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Organization Features · Platform") };
}

export default async function PlatformOrgFeaturesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ search?: string }>;
}) {
  const [{ id }, { search }] = await Promise.all([params, searchParams]);
  return <FeatureView orgId={id} search={search} />;
}
