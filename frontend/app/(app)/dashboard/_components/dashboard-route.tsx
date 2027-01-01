import { notFound, redirect } from "next/navigation";

import { availableViews, isSupportOnly, resolveView, type DashboardView } from "@/lib/dashboard/views";
import ROUTES from "@/lib/routes";
import { getCurrentUser } from "@/lib/server/auth";
import { getMyPermissions } from "@/lib/server/permissions";
import { getSavedDashboardView } from "@/lib/server/ui-prefs";
import { isTutorOrg } from "@/lib/tutor/server";
import { DashboardScreen } from "./dashboard-screen";

export async function DashboardRoute({ requested }: { requested?: DashboardView }) {
  const [user, perms, saved] = await Promise.all([getCurrentUser(), getMyPermissions(), getSavedDashboardView()]);
  if (!user) redirect(ROUTES.LOGIN);
  if (await isTutorOrg()) redirect(ROUTES.MY_CLASSES);
  if (isSupportOnly(perms)) redirect(ROUTES.SUPPORT_QUEUE);
  if (requested && !availableViews(perms).includes(requested)) notFound();

  const firstName = user.name.trim().split(" ")[0] || user.email;
  return <DashboardScreen firstName={firstName} perms={perms} userId={user.id} view={requested ?? resolveView(perms, saved)} />;
}
