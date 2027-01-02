import { getI18n } from "@/lib/server/i18n";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { TierSelector } from "@/components/shared/tier-selector";
import { FEATURE_META } from "@/lib/features";
import type { FeatureGroupList } from "@/lib/feature-groups";
import type { AdminOrgSummary } from "@/lib/orgs/types";
import ROUTES from "@/lib/routes";
import { apiGet, nullIfMissing } from "@/lib/server/api";
import { getPublicPricingTiers } from "@/lib/server/pricing";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import { OrgFeatureFlagRow, type OrgFeatureFlagData } from "./[id]/org-feature-flag-row";
import { setOrgTierAction } from "./[id]/actions";
import { CreateGroupForm } from "./groups/create-group-form";
import { OrgFeatureTable } from "./org-feature-table";
import { OrgSearch } from "./org-search";
import { PreviewControl } from "./preview-control";

interface Props {
  /** Organization whose switches are shown; the first one when omitted. */
  orgId?: string;
  search?: string;
}

export async function FeatureView({ orgId, search }: Props) {
  const { t, plural } = await getI18n();
  const searchTerm = search?.trim() ?? "";
  const qs = searchTerm ? `?${new URLSearchParams({ search: searchTerm })}` : "";
  const [page, { items: groups, available_features }, tiers, byId] = await Promise.all([
    apiGet<Page<AdminOrgSummary>>(`/api/admin/orgs${qs}`),
    apiGet<FeatureGroupList>("/api/admin/features/groups"),
    getPublicPricingTiers("org"),
    orgId ? apiGet<Page<AdminOrgSummary>>(`/api/admin/orgs?search=${encodeURIComponent(orgId)}`) : null,
  ]);
  // A search only filters the organization picker, so the default org must not depend on it.
  const org = byId
    ? byId.items.find((o) => o.id === orgId)
    : searchTerm
      ? (await apiGet<Page<AdminOrgSummary>>("/api/admin/orgs")).items[0]
      : page.items[0];
  const flagList = org
    ? await apiGet<{ flags: OrgFeatureFlagData[] }>(`/api/admin/features/orgs/${encodeURIComponent(org.id)}`).catch(nullIfMissing)
    : null;
  if (orgId && (!org || !flagList)) notFound();
  const previewable = new Set(available_features);

  return (
    <div className="page-container">
      <PageHeader
        title={t("Features")}
        description={t("Switch features on or off for an organization, or limit one to a preview group.")}
      />

      {!org || !flagList ? (
        <div className="empty-state mt-6">
          <p className="text-muted-foreground">{t("No organizations found.")}</p>
        </div>
      ) : (
        <>
          <section className="mt-6 card-base flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <details className="min-w-0 flex-1" key={org.id}>
              <summary className="cursor-pointer text-sm font-medium text-foreground">
                {t("Organization: {name} (change)", { name: org.name })}
              </summary>
              <div className="my-4">
                <OrgSearch />
              </div>
              {page.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("No organizations match that search.")}</p>
              ) : (
                <OrgFeatureTable key={searchTerm} page={page} search={searchTerm} />
              )}
            </details>
            <TierSelector currentTierId={org.tier_id} tiers={tiers} onSelect={setOrgTierAction.bind(null, org.id)} />
          </section>

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="text-muted-foreground">{t("Preview groups:")}</span>
            {groups.map((g) => (
              <Link className="font-medium hover:underline" href={ROUTES.platformFeatureGroup(g.slug)} key={g.slug}>
                {g.name} ({plural({ one: "{count} member", other: "{count} members" }, g.member_count)})
              </Link>
            ))}
            <details className="w-full">
              <summary className="cursor-pointer text-muted-foreground">{t("New group")}</summary>
              <div className="mt-4">
                <CreateGroupForm />
              </div>
            </details>
          </div>

          <section className="mt-4 card-base">
            {flagList.flags.map((flag) => (
              <OrgFeatureFlagRow
                flag={flag}
                key={`${org.id}:${flag.key}:${flag.enabled}:${flag.default}`}
                orgId={org.id}
                preview={
                  previewable.has(flag.key) ? (
                    <PreviewControl featureKey={flag.key} featureLabel={FEATURE_META[flag.key].label} groups={groups} />
                  ) : null
                }
              />
            ))}
          </section>
        </>
      )}
    </div>
  );
}
