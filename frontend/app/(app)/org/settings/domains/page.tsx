import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getOrgDomains } from "@/lib/orgs/server";
import { OrgChangeRequests } from "@/components/change-requests/org-change-requests";
import { DomainList } from "@/app/(app)/org/settings/domains/domain-list";
import { AddDomainForm } from "@/app/(app)/org/settings/domains/add-domain-form";
import { getMyPermissions, permissionDenied } from "@/lib/server/permissions";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import ROUTES from "@/lib/routes";
import { getCurrentOrgId } from "@/lib/server/claims";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Domains · Organization settings") };
}


export default async function DomainsPage() {
  const { t } = await getI18n();
  const myPerms = await getMyPermissions();
  if (!myPerms.includes(PERMISSIONS.ADMIN.MANAGE_SECURITY)) {
    permissionDenied();
  }

  const orgId = await getCurrentOrgId();
  if (!orgId) redirect(ROUTES.ORG_SELECT);

  const domains = await getOrgDomains(orgId);

  return (
    <div className="space-y-8">
      <OrgChangeRequests kinds={["domain_add", "domain_auto_join", "domain_remove"]} orgId={orgId} />
      <div className="card-base">
        <h2 className="subsection-title text-foreground mb-1">{t("Add a domain")}</h2>
        <p className="text-sm text-muted-foreground mb-4">
          {t("Verified domains allow members to join automatically with a matching email address.")}
        </p>
        <AddDomainForm orgId={orgId} />
      </div>

      <div>
        <h2 className="subsection-title text-foreground mb-4">
          {t("Configured domains")}
        </h2>
        <DomainList domains={domains} orgId={orgId} />
      </div>
    </div>
  );
}
