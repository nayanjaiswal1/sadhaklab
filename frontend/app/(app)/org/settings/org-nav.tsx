"use client";

import { useI18n } from "@/lib/i18n/context";
import { SettingsMobileNav, SettingsDesktopNav } from "@/app/(app)/settings/_components/settings-nav";
import { usePermissions } from "@/lib/auth/permissions";
import { visibleOrgSettingsNav } from "@/lib/org-settings-nav";

export function OrgSettingsNav({ variant }: { variant: "mobile" | "desktop" }) {
  const { t } = useI18n();
  const groups = [{ label: t("Organization"), items: visibleOrgSettingsNav(usePermissions()) }];
  return variant === "mobile" ? <SettingsMobileNav groups={groups} /> : <SettingsDesktopNav groups={groups} />;
}
