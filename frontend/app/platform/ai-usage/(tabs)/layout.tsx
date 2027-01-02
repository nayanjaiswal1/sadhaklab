import { getI18n } from "@/lib/server/i18n";
import { RouteTabs } from "@/components/layout/route-tabs";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import ROUTES from "@/lib/routes";
import { isCurrentUserPlatformOwner } from "@/lib/server/auth";

export default async function PlatformAiUsageLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  const owner = await isCurrentUserPlatformOwner();
  return (
    <div className="page-container">
      <PageHeader
        description={t("LLM calls, tokens and estimated cost by model, feature and org, plus the quota and budget limits that stopped calls. Costs are USD estimates from the price table.")}
        title={t("AI usage")}
      />
      <div className="mt-6">
        <RouteTabs
          tabs={[
            { label: t("Overview"), href: ROUTES.PLATFORM_AI_USAGE, exact: true },
            { label: t("By org & budgets"), href: ROUTES.PLATFORM_AI_USAGE_ORGS },
            ...(owner ? [{ label: t("AI settings"), href: ROUTES.PLATFORM_AI_USAGE_SETTINGS }] : []),
          ]}
        />
        {children}
      </div>
    </div>
  );
}
