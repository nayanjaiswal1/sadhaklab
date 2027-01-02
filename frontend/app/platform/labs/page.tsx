import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { isPlatformAdmin } from "@/lib/labs/builder/server";
import { ImportLabsetButton } from "./import-labset-button";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Platform labs") };
}

export default async function PlatformLabsPage() {
  const { t } = await getI18n();
  if (!(await isPlatformAdmin())) notFound();

  return (
    <div className="page-container">
      <PageHeader
        description={t("Publish the tested debug labs to this site. Use it when learners see “Lab not available yet.” The build must have published a lab set for this site first.")}
        title={t("Platform labs")}
      />
      <div className="mt-6">
        <ImportLabsetButton />
      </div>
    </div>
  );
}
