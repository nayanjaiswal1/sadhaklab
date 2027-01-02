import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePlatformOwner } from "@/lib/server/auth";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import { fetchPlatformStats } from "@/lib/jobs/admin-server";
import { QuotaForm } from "@/app/platform/orgs/[id]/quotas/quota-form";
import ROUTES from "@/lib/routes";
import type { OrgJobStats } from "@/lib/jobs/types";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Edit quota") };
}

export default async function PlatformOrgQuotasPage({ params }: PageProps) {
  const { rich, t } = await getI18n();
  await requirePlatformOwner();
  const { id: orgID } = await params;
  const statsData = await fetchPlatformStats();
  const orgStats: OrgJobStats | undefined = statsData.per_org.find(
    (o) => o.org_id === orgID,
  );

  if (!orgStats) notFound();

  return (
    <div className="page-container">
      <Breadcrumb
        items={[
          { href: ROUTES.PLATFORM_JOBS, label: t("Jobs") },
          { href: `${ROUTES.PLATFORM_JOBS}?org_id=${encodeURIComponent(orgID)}`, label: orgStats.org_name },
          { label: t("Edit quota") },
        ]}
      />

      <PageHeader
        title={t("Edit quota")}
        description={<p className="text-muted-foreground mt-1">
            {rich("Adjust job throughput limits for {strong}.", { strong: <strong key="strong">{orgStats.org_name}</strong> })}
          </p>} />

      <section className="mt-8">
        <h2 className="section-title mb-4">{t("Current usage")}</h2>
        <div className="grid-stats">
          <StatCard label={t("Running")} value={orgStats.running} />
          <StatCard label={t("Queued")} value={orgStats.queued} />
          <StatCard highlight={orgStats.failed > 0} label={t("Failed")} value={orgStats.failed} />
          <StatCard highlight={orgStats.dead > 0} label={t("Dead")} value={orgStats.dead} />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="section-title mb-4">{t("Limits")}</h2>
        <QuotaForm current={orgStats.quota} orgID={orgID} />
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div className="card-base">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${highlight ? "text-destructive" : "text-foreground"}`}>
        {value}
      </p>
    </div>
  );
}
