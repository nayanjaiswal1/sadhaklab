import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import type { Org } from "@/lib/orgs/types";
import { OrgTypeCard } from "@/app/(app)/org/settings/org-type-card";
import { getPlacementSettings } from "@/lib/adaptive/server";
import { PlacementSettingsForm } from "@/app/(app)/org/settings/placement-settings-form";
import { OrgBrandingCard } from "@/app/(app)/org/settings/org-branding-card";
import { apiGet, nullIfMissing } from "@/lib/server/api";
import ROUTES from "@/lib/routes";
import { getCurrentOrgId } from "@/lib/server/claims";
import { getMyPermissions, permissionDenied } from "@/lib/server/permissions";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { OrgChangeRequests } from "@/components/change-requests/org-change-requests";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Overview · Organization settings") };
}


function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "active": return "default";
    case "onboarding": return "secondary";
    case "suspended": return "destructive";
    default: return "outline";
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case "pending_verification": return "Pending verification";
    case "onboarding": return "Setting up";
    case "active": return "Active";
    case "suspended": return "Suspended";
    case "archived": return "Archived";
    default: return status;
  }
}

export default async function OrgSettingsPage() {
  const { rich, t, text } = await getI18n();
  const orgId = await getCurrentOrgId();
  if (!orgId) redirect(ROUTES.ORG_SELECT);

  const myPerms = await getMyPermissions();
  if (!myPerms.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) {
    permissionDenied();
  }

  const [org, placement] = await Promise.all([apiGet<Org>(`/api/orgs/${orgId}`).catch(nullIfMissing), getPlacementSettings().catch(() => null)]);
  if (!org) notFound();
  const canManageSecurity = myPerms.includes(PERMISSIONS.ADMIN.MANAGE_SECURITY);

  const seatPct =
    org.seat_limit !== null && org.seat_limit > 0
      ? Math.min(100, Math.round((org.active_member_count / org.seat_limit) * 100))
      : null;

  return (
    <div className="space-y-6">
      {canManageSecurity && <OrgChangeRequests kinds={["org_activate"]} orgId={orgId} />}
      <div className="card-base">
        <div className="flex items-start gap-4">
          <div className="h-14 w-14 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
            {org.logo_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                alt={t("{name} logo", { name: org.name })}
                className="h-14 w-14 rounded-lg object-cover"
                src={org.logo_url}
              />
            ) : (
              <Building2 aria-hidden className="h-7 w-7 text-muted-foreground" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h2 className="section-title truncate">
                {org.name}
              </h2>
              <Badge variant={statusVariant(org.status)}>
                {text(statusLabel(org.status))}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mb-1">
              {rich("Slug: {span}", { span: <span key="span" className="font-mono text-foreground">{org.slug}</span> })}
            </p>
            {org.description && (
              <p className="text-sm text-muted-foreground mt-2">{org.description}</p>
            )}
          </div>
        </div>

        <div className="mt-6 border-t border-border pt-5">
          <div className="flex-between mb-2">
            <span className="text-sm font-medium text-foreground">{t("Members")}</span>
            <span className="text-sm text-muted-foreground">
              {org.seat_limit !== null
                ? t("{used} / {limit} seats", { used: org.active_member_count, limit: org.seat_limit })
                : t("{count} active", { count: org.active_member_count })}
            </span>
          </div>
          {seatPct !== null && (
            /* eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- styled track+fill (.progress-track) driven by a CSS var; a native <progress> can't express that fill */
            <div aria-valuemax={100} aria-valuemin={0} aria-valuenow={seatPct} className="progress-track" role="progressbar">
              { }
              <div className="progress-fill" style={{ "--progress": `${seatPct}%` } as React.CSSProperties} />
            </div>
          )}
        </div>

        {org.status === "onboarding" && canManageSecurity && (
          <div className="mt-5 p-4 rounded-lg bg-muted border border-border">
            <p className="text-sm text-muted-foreground mb-3">
              {t("Your organization setup is almost complete. Activate to make it live for your members.")}
            </p>
            <Button asChild size="sm">
              <Link href={ROUTES.orgSetup(org.id)}>{t("Finish setup")}</Link>
            </Button>
          </div>
        )}
      </div>

      <OrgBrandingCard logoUrl={org.logo_url} orgId={org.id} orgName={org.name} />
      <OrgTypeCard orgId={org.id} orgType={org.org_type} />
      <div className="card-base flex flex-col gap-4">
        <div>
          <h2 className="section-title">{t("Placement tests")}</h2>
          <p className="text-sm text-muted-foreground">{t("Scores that decide a learner's level on a path, and how long they wait before a retake.")}</p>
        </div>
        {placement ? (
          <PlacementSettingsForm initial={placement} />
        ) : (
          <p className="text-sm text-destructive" role="alert">{t("Couldn't load the placement settings. Refresh to try again.")}</p>
        )}
      </div>
    </div>
  );
}
