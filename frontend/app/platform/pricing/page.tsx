import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import { getAdminPricingTiers } from "@/lib/server/pricing";
import { getAdminPlanLimits, type PlanLimit } from "@/lib/server/entitlements";
import { PricingTierCard } from "./pricing-tier-card";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Pricing · Platform") };
}

export default async function PlatformPricingPage() {
  const { t } = await getI18n();
  const tiers = await getAdminPricingTiers();
  const limitsByTier = Object.fromEntries(
    await Promise.all(tiers.map(async (tier) => [tier.id, await getAdminPlanLimits(tier.id)] as [string, PlanLimit[]])),
  );
  const individual = tiers.filter((tier) => tier.audience === "individual");
  const org = tiers.filter((tier) => tier.audience === "org");

  return (
    <div className="page-container">
      <PageHeader title={t("Pricing")} description={t("The plans shown on the home page, the organizations page and Billing. Changes show right away.")} />

      <section className="mt-6">
        <h2 className="section-title">{t("Individual")}</h2>
        <div className="mt-4 grid-responsive">
          {individual.map((tier) => (
            <PricingTierCard key={tier.id} limits={limitsByTier[tier.id]} tier={tier} />
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="section-title">{t("Organization")}</h2>
        <div className="mt-4 grid-responsive">
          {org.map((tier) => (
            <PricingTierCard key={tier.id} limits={limitsByTier[tier.id]} tier={tier} />
          ))}
        </div>
      </section>
    </div>
  );
}
