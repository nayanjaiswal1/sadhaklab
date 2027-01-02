"use client";

import { useI18n } from "@/lib/i18n/context";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

import { buttonVariants } from "@nayanjaiswal1/kit/ui/button";
import ROUTES from "@/lib/routes";
import { nearLimit, usagePercent, USAGE_LABELS, type OrgUsage } from "@/lib/orgs/usage";

interface UsageBannerProps {
  usage: OrgUsage | null;
}

export function UsageBanner({ usage }: UsageBannerProps) {
  const { t } = useI18n();
  const near = usage ? nearLimit(usage.usage) : [];
  if (!usage || near.length === 0) return null;
  const worst = near[0];
  const full = usagePercent(worst) >= 100;
  const label = USAGE_LABELS[worst.key] ?? worst.key;
  return (
    <output className="card-base mb-6 flex flex-wrap items-center gap-4 border-warning/40 p-4">
      <AlertTriangle aria-hidden className="h-5 w-5 shrink-0 text-warning" />
      <p className="min-w-0 flex-1 text-sm text-foreground">
        {full
          ? t("{label} is full on the {tier} plan. New uploads are blocked until you free space or upgrade.", { label, tier: usage.tier_name })
          : t("{label} is {worst}% used on the {tier} plan.", { label, worst: usagePercent(worst), tier: usage.tier_name })}
      </p>
      <Link className={buttonVariants({ size: "sm" })} href={ROUTES.CONTACT}>
        {t("Upgrade plan")}
      </Link>
    </output>
  );
}
