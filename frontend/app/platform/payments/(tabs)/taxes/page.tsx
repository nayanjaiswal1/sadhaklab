import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { getTaxRates } from "@/lib/billing/server";
import { TaxRates } from "./tax-rates";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Taxes · Platform") };
}

export default async function TaxesPage() {
  const { t } = await getI18n();
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        {t("Tax is added on top of the price at checkout. While any rate is on, buyers must give a billing address. To change a rate, add a new one and turn the old one off. Past invoices never change.")}
      </p>
      <TaxRates page={await getTaxRates()} />
    </div>
  );
}
