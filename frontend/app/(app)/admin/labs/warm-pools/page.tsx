import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/server/auth";
import { isPlatformStaff } from "@/lib/platform";
import { apiGet } from "@/lib/server/api";
import { WarmPoolTable, type WarmPoolRowData } from "./warm-pool-table";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Lab warm pools") };
}

export default async function WarmPoolsPage() {
  if (!isPlatformStaff(await getCurrentUser())) notFound();

  const { images } = await apiGet<{ images: WarmPoolRowData[] }>("/api/admin/labs/warm-pools");

  return (
    <div className="page-container">
      <WarmPoolTable images={images} />
    </div>
  );
}
