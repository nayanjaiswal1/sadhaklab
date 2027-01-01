import type { Metadata } from "next";

import { getI18n } from "@/lib/server/i18n";
import { DashboardRoute } from "./_components/dashboard-route";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Dashboard"), description: t("Your MindForge dashboard.") };
}

export default function DashboardPage() {
  return <DashboardRoute />;
}
