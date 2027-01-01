import type { Metadata } from "next";
import { FeatureView } from "../feature-view";

export const metadata: Metadata = {
  title: "Organization Features · Platform",
};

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
