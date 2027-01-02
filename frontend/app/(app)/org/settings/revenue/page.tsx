import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { getOrgPayouts, getRevenueSettings } from "@/lib/billing/server";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { requireAnyPermission } from "@/lib/server/permissions";
import { getPaymentsCurrency } from "@/lib/server/payments";
import { PayoutQueue } from "./payout-queue";
import { RevenueSettingsForm } from "./revenue-settings-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Revenue and payouts") };
}

export default async function RevenueSettingsPage() {
  const { t } = await getI18n();
  await requireAnyPermission([PERMISSIONS.ADMIN.MANAGE_ORG]);
  const [settings, payouts, currency] = await Promise.all([getRevenueSettings(), getOrgPayouts(), getPaymentsCurrency()]);
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h2 className="section-title">{t("Payouts")}</h2>
        <p className="text-sm text-muted-foreground">{t("Send the money yourself, then mark each payout as paid.")}</p>
        <PayoutQueue page={payouts} />
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="section-title">{t("Revenue settings")}</h2>
        <RevenueSettingsForm currency={currency} initial={settings} />
      </section>
    </div>
  );
}
