import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isDashboardView, viewLabel } from "@/lib/dashboard/views";
import { getI18n } from "@/lib/server/i18n";
import { DashboardRoute } from "../_components/dashboard-route";

interface DashboardViewPageProps {
  params: Promise<{ view: string }>;
}

export async function generateMetadata({ params }: DashboardViewPageProps): Promise<Metadata> {
  const [{ view }, { t }] = await Promise.all([params, getI18n()]);
  return { title: isDashboardView(view) ? `${t(viewLabel(view))} · ${t("Dashboard")}` : t("Dashboard") };
}

export default async function DashboardViewPage({ params }: DashboardViewPageProps) {
  const { view } = await params;
  if (!isDashboardView(view)) notFound();
  return <DashboardRoute requested={view} />;
}
