import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { Database, History } from "lucide-react";
import { SectionHeader } from "@nayanjaiswal1/kit/ui/section-header";
import { getOrgDataExports, getOrgRetention } from "@/lib/orgs/server";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { getMyPermissions, permissionDenied } from "@/lib/server/permissions";
import { ExportPanel } from "@/app/(app)/org/settings/data/export-panel";
import { RetentionForm } from "@/app/(app)/org/settings/data/retention-form";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Data & retention · Organization settings") };
}

export default async function OrgDataPage() {
  const { t } = await getI18n();
  const myPerms = await getMyPermissions();
  if (!myPerms.includes(PERMISSIONS.ADMIN.MANAGE_SECURITY)) permissionDenied();

  const [exports, retention] = await Promise.all([getOrgDataExports(), getOrgRetention()]);

  return (
    <div className="space-y-6">
      <div className="card-base">
        <SectionHeader
          description={t("Download your organization's members, groups, enrollments and progress, assessment results and authored content as a zip of CSV and JSON files. Each export is recorded in the audit log, and its download link expires after 3 days.")}
          icon={Database}
          title={t("Export your data")}
        />
        <div className="mt-6">
          <ExportPanel exports={exports} />
        </div>
      </div>

      <div className="card-base">
        <SectionHeader
          description={t("Choose how long activity and attempt-event history is kept. By default everything is kept.")}
          icon={History}
          title={t("Retention")}
        />
        <div className="mt-6">
          <RetentionForm retention={retention} />
        </div>
      </div>
    </div>
  );
}
