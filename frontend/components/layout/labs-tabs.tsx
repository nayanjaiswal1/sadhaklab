import { getI18n } from "@/lib/server/i18n";
import { RouteTabs } from "@/components/layout/route-tabs";
import { isCurrentUserPlatformOwner } from "@/lib/server/auth";
import ROUTES from "@/lib/routes";

export async function LabsTabs() {
  const { t } = await getI18n();
  if (!(await isCurrentUserPlatformOwner())) return null;
  return (
    <RouteTabs
      tabs={[
        { label: t("Platform labs"), href: ROUTES.PLATFORM_LABS },
        { label: t("Lab economics"), href: ROUTES.PLATFORM_LAB_ECONOMICS },
      ]}
    />
  );
}
