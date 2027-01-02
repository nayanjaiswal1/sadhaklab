import { humanizeKey } from "@/lib/humanize";
import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ReasonActionButton } from "@/components/shared/reason-action-button";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import {
  isOrgBlocked,
  ORG_DELETION_GRACE_DAYS,
  orgStatusLabel,
  orgStatusVariant,
  type PlatformOrgDetail,
} from "@/lib/platform-orgs";
import ROUTES from "@/lib/routes";
import { apiGet, nullIfMissing } from "@/lib/server/api";
import { requirePlatformOwner } from "@/lib/server/auth";
import { deleteOrgAction, restoreOrgAction, suspendOrgAction } from "./actions";
import { TransferOwnership } from "./transfer-ownership";
import { EmailText } from "@/components/shared/email-text";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Organization · Platform") };
}
export const dynamic = "force-dynamic";

export default async function PlatformOrgPage({ params }: { params: Promise<{ id: string }> }) {
  const { rich, t, text, formatDate, formatDateTime } = await getI18n();
  await requirePlatformOwner();
  const { id } = await params;
  const org = await apiGet<PlatformOrgDetail>(`/api/admin/platform/orgs/${id}`).catch(nullIfMissing);
  if (!org) notFound();

  const when = (iso: string | null) => (iso ? formatDateTime(iso) : t("Never"));
  const blocked = isOrgBlocked(org.status);
  const pendingDeletion = org.status === "archived";
  const ownerIds = new Set(org.owners.map((o) => o.user_id));
  const candidates = org.members
    .filter((m) => m.status === "active" && !(ownerIds.has(m.user_id) && ownerIds.size === 1))
    .map((m) => ({ value: m.user_id, label: `${m.name} (${m.email})` }));

  return (
    <div className="page-container">
      <PageHeader
        badge={<Badge variant={orgStatusVariant(org.status)}>{text(orgStatusLabel(org.status))}</Badge>}
        description={<span className="break-all font-mono text-sm text-muted-foreground">{org.slug}</span>}
        title={org.name}
      >
        <Link className="text-sm text-muted-foreground hover:underline" href={ROUTES.PLATFORM_ORGS}>
          {t("Back to organizations")}
        </Link>
      </PageHeader>

      {blocked && (
        <section className="card-base mt-6 border-destructive/40">
          <p className="text-sm font-medium">
            {pendingDeletion
              ? (org.delete_after ? t("Deleted. Restorable until {date}.", { date: formatDate(org.delete_after) }) : t("Deleted. It can still be restored."))
              : t("Suspended. Its members cannot use the organization.")}
          </p>
          <p className="mt-1 break-words text-sm text-muted-foreground">
            {rich("Since {statusChanged}: {statusReason}. Members, courses and progress are kept.", { statusChanged: when(org.status_changed_at), statusReason: org.status_reason ?? t("no reason recorded") })}
          </p>
        </section>
      )}

      <section className="card-base mt-6 grid gap-3 sm:grid-cols-2">
        <p className="text-sm"><span className="text-muted-foreground">{t("Plan:")}{" "}</span>{org.tier_name}</p>
        <p className="text-sm"><span className="text-muted-foreground">{t("Created:")}{" "}</span>{when(org.created_at)}</p>
        <p className="min-w-0 break-words text-sm">
          <span className="text-muted-foreground">{t("Owner:")}{" "}</span>
          {org.owners.length > 0 ? org.owners.map((o) => `${o.name} (${o.email})`).join(", ") : t("none")}
        </p>
        <p className="text-sm">
          <span className="text-muted-foreground">{t("Seats:")}{" "}</span>
          {org.seat_limit !== null ? t("{used} of {limit}", { used: org.usage.active_members, limit: org.seat_limit }) : org.usage.active_members}
        </p>
      </section>

      <section className="mt-8">
        <h2 className="section-title">{t("Usage")}</h2>
        <dl className="grid-stats mt-3">
          {[
            [t("Active members"), org.usage.active_members],
            [t("Active learners (learner role, 30 days)"), org.usage.active_learners_30d],
            [t("Courses"), org.usage.courses],
            [t("Groups"), org.usage.groups],
          ].map(([label, value]) => (
            <div className="card-base p-4" key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-sm text-muted-foreground">{rich("Last member activity: {lastActive}", { lastActive: when(org.usage.last_active_at) })}</p>
        <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <Link className="hover:underline" href={ROUTES.platformOrgFeatures(org.id)}>{t("Feature flags")}</Link>
          <Link className="hover:underline" href={ROUTES.platformOrgQuotas(org.id)}>{t("Job quotas")}</Link>
        </p>
      </section>

      <section className="mt-8">
        <h2 className="section-title">{t("Members")}</h2>
        <div className="mt-3">
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead>
                <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
                  <th className="pb-2 pe-6 font-medium">{t("Member")}</th>
                  <th className="pb-2 pe-6 font-medium">{t("Role")}</th>
                  <th className="pb-2 pe-6 font-medium">{t("Status")}</th>
                  <th className="pb-2 font-medium">{t("Last active")}</th>
                </tr>
              </thead>
              <tbody>
                {org.members.map((m) => (
                  <tr className="whitespace-nowrap border-b border-border last:border-0" key={m.user_id}>
                    <td className="min-w-0 py-3 pe-6">
                      <Link className="font-medium hover:underline" href={ROUTES.platformUser(m.user_id)}>{m.name}</Link>
                      <span className="ms-2 break-all text-xs text-muted-foreground"><EmailText email={m.email} /></span>
                    </td>
                    <td className="py-3 pe-6 ">{text(humanizeKey(m.role))}</td>
                    <td className="py-3 pe-6 capitalize">{m.status}</td>
                    <td className="py-3 text-muted-foreground">{when(m.last_active_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
          {org.usage.active_members > org.members.length && (
            <p className="mt-2 text-xs text-muted-foreground">{t("Showing the first {length} members.", { length: org.members.length })}</p>
          )}
        </div>
      </section>

      <section className="mt-8 flex flex-col gap-6">
        <h2 className="section-title">{t("Actions")}</h2>
        {!blocked && candidates.length > 0 && (
          <TransferOwnership candidates={candidates} orgId={org.id} orgName={org.name} />
        )}
        <div className="flex flex-wrap gap-3">
          {blocked ? (
            <ReasonActionButton
              action={restoreOrgAction.bind(null, org.id)}
              description={t("{name} goes back to how it was before, and its members can use it again.", { name: org.name })}
              label={pendingDeletion ? t("Cancel deletion") : t("Restore organization")}
              successMessage={t("Organization restored.")}
              title={t("Restore this organization?")}
            />
          ) : (
            <ReasonActionButton
              action={suspendOrgAction.bind(null, org.id)}
              askReason
              description={t("Members of {name} cannot use it until it is restored. Nothing is deleted, and any paid subscription keeps renewing.", { name: org.name })}
              destructive
              label={t("Suspend organization")}
              successMessage={t("Organization suspended.")}
              title={t("Suspend this organization?")}
            />
          )}
          {!pendingDeletion && (
            <ReasonActionButton
              action={deleteOrgAction.bind(null, org.id)}
              askReason
              description={t("{name} is blocked now and can be restored for {ORGDELETIONGRACEDAYS} days. Nothing is erased in that time. Any paid subscription is cancelled now, and restoring does not bring it back.", { name: org.name, ORGDELETIONGRACEDAYS: ORG_DELETION_GRACE_DAYS })}
              destructive
              label={t("Delete organization")}
              successMessage={t("Organization scheduled for deletion.")}
              title={t("Delete this organization?")}
            />
          )}
        </div>
      </section>
    </div>
  );
}
