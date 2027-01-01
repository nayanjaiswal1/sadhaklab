import type { Metadata } from "next";
import { FeatureView } from "./feature-view";

export const metadata: Metadata = {
  title: "Features · Platform",
};

export default async function PlatformFeaturesPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const { search } = await searchParams;
  return <FeatureView search={search} />;
}
