import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import { PAYMENT_SEARCH_MAX, type PlatformPurchase } from "@/lib/platform-payments";
import { apiGet } from "@/lib/server/api";
import { requirePlatformOwner } from "@/lib/server/auth";
import { PurchaseFilters } from "../purchase-filters";
import { PurchasesTable } from "../purchases-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Payments · Platform") };
}
export const dynamic = "force-dynamic";

export default async function PlatformPurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; status?: string; provider?: string }>;
}) {
  const { t } = await getI18n();
  await requirePlatformOwner();
  const sp = await searchParams;
  const params = new URLSearchParams();
  const search = sp.search?.trim().slice(0, PAYMENT_SEARCH_MAX);
  if (search) params.set("search", search);
  if (sp.status) params.set("status", sp.status);
  if (sp.provider) params.set("provider", sp.provider);
  const query = params.toString();
  const page = await apiGet<Page<PlatformPurchase>>(`/api/admin/platform/payments/purchases${query ? `?${query}` : ""}`);

  return (
    <>
      <PurchaseFilters />
      <section className="mt-6">
        {page.items.length === 0 ? (
          <div className="empty-state">
            <p className="text-muted-foreground">{query ? t("No purchases match these filters.") : t("No purchases yet.")}</p>
          </div>
        ) : (
          <PurchasesTable page={page} query={query} />
        )}
      </section>
    </>
  );
}
