import Link from "next/link";
import { Suspense } from "react";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Skeleton } from "@nayanjaiswal1/kit/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { availableViews, viewLabel, type DashboardView } from "@/lib/dashboard/views";
import ROUTES from "@/lib/routes";
import { apiGet } from "@/lib/server/api";
import { getCurrentOrgId } from "@/lib/server/claims";
import { getI18n } from "@/lib/server/i18n";
import { ViewTabs } from "./view-tabs";
import { LearningView } from "./views/learning-view";
import { OrganizationView } from "./views/organization-view";
import { TeachingView } from "./views/teaching-view";

const ACTIONS: Partial<Record<DashboardView, { label: string; href: string; permission: string }>> = {
  organization: { label: "Invite people", href: ROUTES.ORG_SETTINGS_INVITES, permission: PERMISSIONS.ADMIN.MANAGE_MEMBERS },
  teaching: { label: "New course", href: ROUTES.COURSE_NEW, permission: PERMISSIONS.COURSES.CREATE },
};

interface DashboardScreenProps {
  view: DashboardView;
  perms: readonly string[];
  userId: string;
  firstName: string;
}

export async function DashboardScreen({ view, perms, userId, firstName }: DashboardScreenProps) {
  const orgId = view === "organization" ? await getCurrentOrgId() : null;
  const [org, { t }] = await Promise.all([
    orgId ? apiGet<{ name: string }>(`/api/orgs/${orgId}`).catch(() => null) : null,
    getI18n(),
  ]);
  const views = availableViews(perms);
  const action = ACTIONS[view];
  const title = view === "learning" ? t("Welcome back, {name}", { name: firstName }) : (org?.name ?? t(viewLabel(view)));

  return (
    <div className="page-container flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title min-w-0 truncate">{title}</h1>
        {action && perms.includes(action.permission) && (
          <Button asChild size="sm"><Link href={action.href}>{action.label}</Link></Button>
        )}
      </header>
      {views.length > 1 && <ViewTabs current={view} label={t("Dashboard views")} tabs={views.map((v) => ({ view: v, label: t(viewLabel(v)) }))} />}
      <Suspense fallback={<Skeleton className="h-64" />} key={view}>
        {view === "organization" && <OrganizationView perms={perms} />}
        {view === "teaching" && <TeachingView perms={perms} userId={userId} />}
        {view === "learning" && <LearningView coursesOnly={!perms.includes(PERMISSIONS.PRACTICE.USE)} />}
      </Suspense>
    </div>
  );
}
