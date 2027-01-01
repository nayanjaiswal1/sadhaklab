"use server";

import { isDashboardView, type DashboardView } from "@/lib/dashboard/views";
import { apiAction } from "@/lib/server/api";

export async function saveDashboardViewAction(view: DashboardView): Promise<void> {
  if (!isDashboardView(view)) return;
  await apiAction("POST", "/api/user/onboarding", { ui_prefs: { dashboard_view: view } });
}
