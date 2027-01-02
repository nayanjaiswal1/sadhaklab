import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import { EMAIL_SEARCH_MAX, type EmailSuppression } from "@/lib/platform-email";
import { apiGet } from "@/lib/server/api";
import { requirePlatformStaff } from "@/lib/server/auth";
import { SuppressionForm } from "../../suppression-form";
import { SuppressionsTable } from "../../suppressions-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Email suppressions · Platform") };
}
export const dynamic = "force-dynamic";

export default async function PlatformEmailSuppressionsPage({ searchParams }: { searchParams: Promise<{ search?: string }> }) {
  const { t } = await getI18n();
  await requirePlatformStaff();
  const sp = await searchParams;
  const params = new URLSearchParams();
  const search = sp.search?.trim().slice(0, EMAIL_SEARCH_MAX);
  if (search) params.set("search", search);
  const query = params.toString();
  const page = await apiGet<Page<EmailSuppression>>(`/api/admin/platform/email/suppressions${query ? `?${query}` : ""}`);

  return (
    <>
      <SuppressionForm />
      <p className="mt-3 text-sm text-muted-foreground">
        {t("Suppressed addresses are never mailed. Hard bounces and spam complaints are added automatically from the provider; removing one sends to that address again.")}
      </p>
      <section className="mt-6">
        {page.items.length === 0 ? (
          <div className="empty-state">
            <p className="text-muted-foreground">{t("No suppressed addresses match.")}</p>
          </div>
        ) : (
          <SuppressionsTable page={page} query={query} />
        )}
      </section>
    </>
  );
}
