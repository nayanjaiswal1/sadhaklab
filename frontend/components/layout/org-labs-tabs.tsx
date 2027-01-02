import { getI18n } from "@/lib/server/i18n";
import { RouteTabs } from "@/components/layout/route-tabs";
import { getCurrentUser } from "@/lib/server/auth";
import { isPlatformStaff } from "@/lib/platform";
import ROUTES from "@/lib/routes";

export async function OrgLabsTabs() {
  const { t } = await getI18n();
  const staff = isPlatformStaff(await getCurrentUser());
  return (
    <RouteTabs
      tabs={[
        { label: t("Settings"), href: ROUTES.ORG_SETTINGS_LABS },
        { label: t("Usage"), href: ROUTES.ADMIN_LABS_USAGE },
        ...(staff ? [{ label: t("Warm pools"), href: ROUTES.ADMIN_LABS_WARM_POOLS }] : []),
      ]}
    />
  );
}
